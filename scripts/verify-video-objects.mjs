import { S3Client, HeadObjectCommand } from "@aws-sdk/client-s3";

const s3 = new S3Client({
  endpoint: process.env.B2_ENDPOINT,
  region: process.env.B2_REGION,
  credentials: {
    accessKeyId: process.env.B2_KEY_ID,
    secretAccessKey: process.env.B2_APPLICATION_KEY,
  },
});

const bucket = process.env.B2_BUCKET_NAME;

const keys = [
  {
    title: "video 1",
    key: "7e4fe0c3-630c-4767-9396-5e3d53cbfbea/b65be647-2f2c-4eb6-b219-c3b590833be2-20250827_191057_1_.mp4",
  },
  {
    title: "video",
    key: "7e4fe0c3-630c-4767-9396-5e3d53cbfbea/64c70929-f086-4b4c-a5ce-79d98561d5ab-video.mp4",
  },
];

try {
  for (const video of keys) {
    try {
      const result = await s3.send(
        new HeadObjectCommand({
          Bucket: bucket,
          Key: video.key,
        }),
      );

      console.log(
        `${video.title}: FOUND; bytes=${result.ContentLength}; type=${result.ContentType ?? "unknown"}`,
      );
    } catch (error) {
      const status = error.$metadata?.httpStatusCode;
      console.log(
        `${video.title}: NOT VERIFIED; HTTP=${status ?? "unknown"}; code=${error.name}`,
      );
    }
  }
} finally {
  s3.destroy();
}
