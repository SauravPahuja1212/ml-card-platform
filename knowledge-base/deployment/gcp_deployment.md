# GCP Deployment

## Reference stack

- Compute: Cloud Run (or GKE for advanced control)
- Registry: Artifact Registry
- Database: Firestore/Cloud SQL/Mongo-compatible managed store
- Object storage: GCS
- Secrets: Secret Manager
- Observability: Cloud Logging + Cloud Monitoring

## Step-by-step

1. Build and push images to Artifact Registry.
2. Deploy gateway service (public ingress) to Cloud Run.
3. Deploy ai-service with internal-only ingress.
4. Configure VPC connector if private DB access required.
5. Inject env vars and secrets from Secret Manager.
6. Configure min/max instances and concurrency.
7. Add Monitoring alerts for latency/error budget.

## Example commands

```bash
gcloud builds submit --tag <region>-docker.pkg.dev/<project>/ai/gateway:<tag> ./ai-platform/gateway
gcloud builds submit --tag <region>-docker.pkg.dev/<project>/ai/ai-service:<tag> ./ai-platform/ai-service-java
```

## Production checks

- authenticated requests pass through gateway
- ai-service inaccessible from public internet
- rollout and rollback scripts validated

## Why this matters

Cloud Run provides fast operational simplicity while preserving isolation and scale.
