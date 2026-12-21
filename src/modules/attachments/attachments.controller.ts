
import {
  Controller,
  Get,
  Param,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  BadRequestException
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { randomUUID } from 'crypto';
import {
  Delete,
  StreamableFile,
} from '@nestjs/common';
import * as CFB from 'cfb';
import * as yauzl from 'yauzl';
import { createReadStream } from 'fs';
import { AttachmentsService } from './attachments.service';
import { fromFile } from 'file-type';
import { unlink } from 'fs/promises';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { type AuthenticatedUser, CurrentUser } from '../auth/decorators/current-user.decorator';


function validateLegacyOfficeFile(filePath: string, extension: string): boolean {
  try {
    const container = CFB.read(filePath, { type: 'file' });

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
  filePath: string,
  extension: string,
): Promise<boolean> {
  const MAX_ENTRIES = 2000;
  const MAX_TOTAL_SIZE = 100 * 1024 * 1024; // 100 MB
  const MAX_ENTRY_SIZE = 50 * 1024 * 1024; // 50 MB
  const MAX_COMPRESSION_RATIO = 200;
  const MAX_MANIFEST_SIZE = 1024 * 1024; // 1 MB

  return new Promise((resolve) => {
    yauzl.open(
      filePath,
      {
        lazyEntries: true,
        autoClose: true,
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
          zipFile.close();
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

          // Skip directory entries.
          if (name.endsWith('/')) {
            zipFile.readEntry();
            return;
          }

          const compressedSize = entry.compressedSize;
          const uncompressedSize = entry.uncompressedSize;

          // Reject entries exceeding the individual size limit.
          if (uncompressedSize > MAX_ENTRY_SIZE) {
            finish(false);
            return;
          }

          // Check the declared compression ratio.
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

              // Check actual decompressed size.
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

  const detectedType = await fromFile(file.path).catch(() => undefined);

  // Image and PDF validation.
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

  // Legacy DOC and XLS files.
  if (extension === '.doc' || extension === '.xls') {
    const expectedMime =
      extension === '.doc'
        ? 'application/msword'
        : 'application/vnd.ms-excel';

    if (file.mimetype !== expectedMime) return false;

    return validateLegacyOfficeFile(file.path, extension);
  }

  // Modern DOCX and XLSX files.
  if (extension === '.docx' || extension === '.xlsx') {
    const expectedMime =
      extension === '.docx'
        ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

    if (file.mimetype !== expectedMime) return false;

    return validateOfficeZip(file.path, extension);
  }

  // Plain text: no fixed magic-byte signature.
  if (extension === '.txt' && file.mimetype === 'text/plain') {
    const fs = await import('fs/promises');
    const buffer = await fs.readFile(file.path);

    // Reject binary/null-byte content.
    return !buffer.includes(0);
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
      storage: diskStorage({
        destination: './uploads',
        filename: (_req, file, callback) => {
          const uniqueName = `${randomUUID()}${extname(file.originalname).toLowerCase()}`;
          callback(null, uniqueName);
        },
      }),
      limits: {
        fileSize: 10 * 1024 * 1024,
      },
      fileFilter: (_req, file, callback) => {
        const allowedMimeTypes = [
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

        if (!allowedMimeTypes.includes(file.mimetype)) {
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
        @UploadedFile()
            file: Express.Multer.File,
        ) {
        if (!file) {
            throw new BadRequestException('File is required');
        }

        try {
            const isValid = await validateFileSignature(file);

            if (!isValid) {
                throw new BadRequestException(
                'File content does not match an allowed file type.',
                );
            }
        } catch (error) {
            await unlink(file.path).catch(() => undefined);
            throw error;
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
        const { attachment, filePath } =
            await this.attachmentsService.findOne(
            user.sub,
            organizationId,
            taskId,
            attachmentId,
            );

        return new StreamableFile(createReadStream(filePath), {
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
