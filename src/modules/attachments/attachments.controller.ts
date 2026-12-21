
import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { extname } from 'path';
import * as CFB from 'cfb';
import * as yauzl from 'yauzl';
import { fromBuffer } from 'file-type';

import { AttachmentsService } from './attachments.service';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  type AuthenticatedUser,
  CurrentUser,
} from '../auth/decorators/current-user.decorator';
import { Readable } from 'node:stream';
import type { ReadableStream as NodeWebReadableStream } from 'node:stream/web';

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'application/pdf',
  'text/plain',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
];

function validateLegacyOfficeFile(
  buffer: Buffer,
  extension: string,
): boolean {
  try {
    const container = CFB.read(buffer, { type: 'buffer' });

    if (extension === '.doc') {
      return Boolean(CFB.find(container, 'WordDocument'));
    }

    if (extension === '.xls') {
      return Boolean(
        CFB.find(container, 'Workbook') ||
        CFB.find(container, 'Book'),
      );
    }

    return false;
  } catch {
    return false;
  }
}

async function validateOfficeZip(
  buffer: Buffer,
  extension: string,
): Promise<boolean> {
  const MAX_ENTRIES = 2000;
  const MAX_TOTAL_SIZE = 100 * 1024 * 1024;
  const MAX_ENTRY_SIZE = 50 * 1024 * 1024;
  const MAX_COMPRESSION_RATIO = 200;
  const MAX_MANIFEST_SIZE = 1024 * 1024;

  return new Promise((resolve) => {
    yauzl.fromBuffer(
      buffer,
      {
        lazyEntries: true,
        validateEntrySizes: true,
      },
      (error, zipFile) => {
        if (error || !zipFile) {
          resolve(false);
          return;
        }

        let hasContentTypes = false;
        let hasExpectedDocument = false;
        let manifest = '';
        let finished = false;
        let entryCount = 0;
        let totalDeclaredSize = 0;
        let totalActualSize = 0;

        const finish = (valid: boolean) => {
          if (finished) return;
          finished = true;
          resolve(valid);
        };

        zipFile.on('error', () => finish(false));

        zipFile.on('entry', (entry) => {
          if (finished) return;

          entryCount++;

          if (entryCount > MAX_ENTRIES) {
            finish(false);
            return;
          }

          const name = entry.fileName.replace(/\\/g, '/');

          if (name.endsWith('/')) {
            zipFile.readEntry();
            return;
          }

          const compressedSize = entry.compressedSize;
          const uncompressedSize = entry.uncompressedSize;

          if (uncompressedSize > MAX_ENTRY_SIZE) {
            finish(false);
            return;
          }

          if (
            uncompressedSize > 0 &&
            (compressedSize === 0 ||
              uncompressedSize / compressedSize >
                MAX_COMPRESSION_RATIO)
          ) {
            finish(false);
            return;
          }

          totalDeclaredSize += uncompressedSize;

          if (totalDeclaredSize > MAX_TOTAL_SIZE) {
            finish(false);
            return;
          }

          if (name === '[Content_Types].xml') {
            hasContentTypes = true;
          }

          if (
            extension === '.docx' &&
            name === 'word/document.xml'
          ) {
            hasExpectedDocument = true;
          }

          if (
            extension === '.xlsx' &&
            name === 'xl/workbook.xml'
          ) {
            hasExpectedDocument = true;
          }

          zipFile.openReadStream(entry, (streamError, stream) => {
            if (streamError || !stream) {
              finish(false);
              return;
            }

            let entryActualSize = 0;
            let entryManifest = '';

            stream.on('data', (chunk: Buffer) => {
              if (finished) return;

              entryActualSize += chunk.length;
              totalActualSize += chunk.length;

              if (
                entryActualSize > MAX_ENTRY_SIZE ||
                totalActualSize > MAX_TOTAL_SIZE
              ) {
                stream.destroy();
                finish(false);
                return;
              }

              if (name === '[Content_Types].xml') {
                if (
                  entryManifest.length + chunk.length >
                  MAX_MANIFEST_SIZE
                ) {
                  stream.destroy();
                  finish(false);
                  return;
                }

                entryManifest += chunk.toString('utf8');
              }
            });

            stream.on('error', () => finish(false));

            stream.on('end', () => {
              if (finished) return;

              if (name === '[Content_Types].xml') {
                manifest = entryManifest;
              }

              zipFile.readEntry();
            });
          });
        });

        zipFile.on('end', () => {
          if (finished) return;

          const expectedContentType =
            extension === '.docx'
              ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml'
              : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml';

          finish(
            hasContentTypes &&
              hasExpectedDocument &&
              manifest.includes(expectedContentType),
          );
        });

        zipFile.readEntry();
      },
    );
  });
}

async function validateFileSignature(
  file: Express.Multer.File,
): Promise<boolean> {
  const extension = extname(file.originalname).toLowerCase();

  const detectedType = await fromBuffer(file.buffer).catch(
    () => undefined,
  );

  const simpleMimeTypes: Record<string, string> = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.pdf': 'application/pdf',
  };

  if (simpleMimeTypes[extension]) {
    return (
      detectedType?.mime === simpleMimeTypes[extension] &&
      file.mimetype === simpleMimeTypes[extension]
    );
  }

  if (extension === '.doc' || extension === '.xls') {
    const expectedMime =
      extension === '.doc'
        ? 'application/msword'
        : 'application/vnd.ms-excel';

    if (file.mimetype !== expectedMime) {
      return false;
    }

    return validateLegacyOfficeFile(file.buffer, extension);
  }

  if (extension === '.docx' || extension === '.xlsx') {
    const expectedMime =
      extension === '.docx'
        ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

    if (file.mimetype !== expectedMime) {
      return false;
    }

    return validateOfficeZip(file.buffer, extension);
  }

  if (extension === '.txt' && file.mimetype === 'text/plain') {
    return !file.buffer.includes(0);
  }

  return false;
}

@UseGuards(JwtAuthGuard)
@Controller('organizations/:organizationId/tasks/:taskId/attachments')
export class AttachmentsController {
  constructor(
    private readonly attachmentsService: AttachmentsService,
  ) {}

  @Post()
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: {
        fileSize: MAX_FILE_SIZE,
      },
      fileFilter: (_req, file, callback) => {
        if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
          return callback(
            new BadRequestException('Unsupported file type'),
            false,
          );
        }

        callback(null, true);
      },
    }),
  )
  async upload(
    @CurrentUser() user: AuthenticatedUser,
    @Param('organizationId', ParseObjectIdPipe)
    organizationId: string,
    @Param('taskId', ParseObjectIdPipe)
    taskId: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('File is required');
    }

    const isValid = await validateFileSignature(file);

    if (!isValid) {
      throw new BadRequestException(
        'File content does not match an allowed file type.',
      );
    }

    return this.attachmentsService.create(
      user.sub,
      organizationId,
      taskId,
      file,
    );
  }

  @Get()
  findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Param('organizationId', ParseObjectIdPipe)
    organizationId: string,
    @Param('taskId', ParseObjectIdPipe)
    taskId: string,
  ) {
    return this.attachmentsService.findAll(
      user.sub,
      organizationId,
      taskId,
    );
  }

  @Get(':attachmentId/download')
  async download(
    @CurrentUser() user: AuthenticatedUser,
    @Param('organizationId', ParseObjectIdPipe)
    organizationId: string,
    @Param('taskId', ParseObjectIdPipe)
    taskId: string,
    @Param('attachmentId', ParseObjectIdPipe)
    attachmentId: string,
  ) {
    const { attachment, stream } =
      await this.attachmentsService.findOne(
        user.sub,
        organizationId,
        taskId,
        attachmentId,
      );

    const nodeStream = Readable.fromWeb(stream as unknown as NodeWebReadableStream);
    return new StreamableFile(nodeStream, {
      type: attachment.mimeType,
      disposition: `attachment; filename*=UTF-8''${encodeURIComponent(attachment.originalName)}`,
      length: attachment.size,
    });
  }

  @Delete(':attachmentId')
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('organizationId', ParseObjectIdPipe)
    organizationId: string,
    @Param('taskId', ParseObjectIdPipe)
    taskId: string,
    @Param('attachmentId', ParseObjectIdPipe)
    attachmentId: string,
  ) {
    return this.attachmentsService.remove(
      user.sub,
      organizationId,
      taskId,
      attachmentId,
    );
  }
}
