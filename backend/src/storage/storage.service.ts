import { Injectable, Logger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import {
  S3Client,
  PutObjectCommand,
  HeadObjectCommand,
  GetObjectCommand,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { v4 as uuidv4 } from 'uuid'

const UPLOAD_TTL = 900    // 15 min for upload presigned URL
const DOWNLOAD_TTL = 3600 // 1 hour for download presigned URL

@Injectable()
export class StorageService {
  private readonly s3: S3Client
  private readonly s3Public: S3Client
  private readonly bucket: string
  private readonly logger = new Logger(StorageService.name)

  constructor(private readonly cfg: ConfigService) {
    this.bucket = cfg.get<string>('YOS_BUCKET', 'ticket-exchange-files')
    const endpoint = cfg.get<string>('YOS_ENDPOINT', 'https://storage.yandexcloud.net')
    const publicEndpoint = cfg.get<string>('YOS_PUBLIC_ENDPOINT', endpoint)
    const region = cfg.get<string>('YOS_REGION', 'ru-central1')
    const credentials = {
      accessKeyId: cfg.get<string>('YOS_ACCESS_KEY', ''),
      secretAccessKey: cfg.get<string>('YOS_SECRET_KEY', ''),
    }
    // Internal client — for HeadObject, PutObject operations
    this.s3 = new S3Client({ endpoint, region, credentials, forcePathStyle: true })
    // Public client — generates presigned URLs that the browser can reach
    this.s3Public = new S3Client({ endpoint: publicEndpoint, region, credentials, forcePathStyle: true })
  }

  generateFileKey(folder: string, originalName: string): string {
    const ext = originalName.split('.').pop()?.toLowerCase() ?? 'bin'
    return `${folder}/${uuidv4()}.${ext}`
  }

  async getPresignedUploadUrl(
    fileKey: string,
    contentType: string,
  ): Promise<string> {
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: fileKey,
      ContentType: contentType,
    })
    return getSignedUrl(this.s3Public, command, { expiresIn: UPLOAD_TTL })
  }

  async getPresignedDownloadUrl(fileKey: string): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: fileKey,
    })
    return getSignedUrl(this.s3Public, command, { expiresIn: DOWNLOAD_TTL })
  }

  async fileExists(fileKey: string): Promise<boolean> {
    try {
      await this.s3.send(new HeadObjectCommand({ Bucket: this.bucket, Key: fileKey }))
      return true
    } catch {
      return false
    }
  }

  async uploadBuffer(
    fileKey: string,
    buffer: Buffer,
    contentType: string,
  ): Promise<void> {
    await this.s3.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: fileKey,
        Body: buffer,
        ContentType: contentType,
      }),
    )
  }
}
