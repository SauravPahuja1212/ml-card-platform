# AWS Deployment

## Reference stack

- Compute: ECS Fargate (gateway + ai-service)
- Registry: ECR
- Database: DocumentDB/RDS/DynamoDB (based on chosen persistence model)
- Object store: S3 (artifacts/log exports)
- Secrets: AWS Secrets Manager
- Observability: CloudWatch + CloudWatch Alarms + X-Ray (optional)

## Step-by-step

1. Build container images.
2. Push images to ECR.
3. Create ECS task definitions for gateway and ai-service.
4. Create ECS services behind ALB (gateway public, ai-service private).
5. Configure env vars from Secrets Manager/SSM.
6. Configure autoscaling policies and health checks.
7. Set alarms for latency, error rate, and unhealthy task count.

## Example commands

```bash
aws ecr get-login-password --region <region> | docker login --username AWS --password-stdin <acct>.dkr.ecr.<region>.amazonaws.com
docker build -t gateway ./ai-platform/gateway
docker build -t ai-service ./ai-platform/ai-service-java
docker tag gateway:latest <acct>.dkr.ecr.<region>.amazonaws.com/gateway:<tag>
docker tag ai-service:latest <acct>.dkr.ecr.<region>.amazonaws.com/ai-service:<tag>
docker push <acct>.dkr.ecr.<region>.amazonaws.com/gateway:<tag>
docker push <acct>.dkr.ecr.<region>.amazonaws.com/ai-service:<tag>
```

## Production checks

- ALB health checks pass
- gateway can reach ai-service privately
- decision latency within SLO
- alarms and dashboards active

## Why this matters

This setup balances managed operations with strong control over networking and scaling.
