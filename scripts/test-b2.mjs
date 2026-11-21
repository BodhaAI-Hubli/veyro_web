import "dotenv/config";
import {
  S3Client,
  HeadBucketCommand,
  ListObjectsV2Command,
} from "@aws-sdk/client-s3";

const required = [
  "B2_ENDPOINT",
  "B2_REGION",
  "B2_BUCKET_NAME",
  "B2_KEY_ID",
  "B2_APPLICATION_KEY",
];

const missing = required.filter((key) => !process.env[key]);

if (missing.length) {
  console.error("Missing environment variables:", missing.join(", "));
  process.exit(1);
}

const s3 = new S3Client({
  endpoint: process.env.B2_ENDPOINT,
  region: process.env.B2_REGION,
  credentials: {
    accessKeyId: process.env.B2_KEY_ID,
    secretAccessKey: process.env.B2_APPLICATION_KEY,
  },
});

try {
  await s3.send(new HeadBucketCommand({ Bucket: process.env.B2_BUCKET_NAME }));

  console.log("B2 bucket connection: SUCCESS");

  const result = await s3.send(
    new ListObjectsV2Command({
      Bucket: process.env.B2_BUCKET_NAME,
      MaxKeys: 5,
    }),
  );

  console.log("Bucket access: SUCCESS");
  console.log("Objects returned:", result.KeyCount ?? 0);
  console.log("Object names are intentionally not displayed.");
} catch (error) {
  console.error("B2 connection failed.");
  console.error("Error name:", error.name);
  console.error("HTTP status:", error.$metadata?.httpStatusCode ?? "unknown");
  console.error("Check endpoint, region, bucket name, and key permissions.");
  process.exitCode = 1;
} finally {
  s3.destroy();
}
