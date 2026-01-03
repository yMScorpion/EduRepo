declare module "@aws-sdk/client-s3" {
  export const S3Client: any
  export const PutObjectCommand: any
  export const GetObjectCommand: any
  export const HeadObjectCommand: any
}

declare module "@aws-sdk/s3-request-presigner" {
  export const getSignedUrl: any
}

declare module "redis" {
  export const createClient: any
}
