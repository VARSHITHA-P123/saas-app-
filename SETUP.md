# Real SaaS Deployment Pipeline - Setup Guide

This guide will help you set up and deploy a real SaaS application to your OpenShift cluster.

## Prerequisites

- Node.js 18+ installed
- Access to OpenShift cluster (IBM Cloud)
- Git repository (optional, can use local)
- OpenShift CLI (`oc`) installed (optional but recommended)

## Step 1: Initial Setup

### 1.1 Install Dependencies

```bash
npm install
```

### 1.2 Configure Environment

1. Copy the example environment file:
```bash
cp .env.example .env
```

2. Edit `.env` and fill in your details:

```env
# Get your OpenShift token:
# 1. Go to: https://console-openshift-console.apps.zps-mcsp1.cp.fyre.ibm.com
# 2. Click your username (top-right)
# 3. Click "Copy login command"
# 4. Click "Display Token"
# 5. Copy the token value

OPENSHIFT_API_URL=https://api.zps-mcsp1.cp.fyre.ibm.com:6443
OPENSHIFT_TOKEN=sha256~your-token-here
OPENSHIFT_NAMESPACE=learning-workspace

# Git Configuration (optional - will use local repo if not configured)
GIT_REPO_URL=https://github.com/yourusername/saas-app.git
GIT_USERNAME=your-github-username
GIT_TOKEN=your-github-token
GIT_BRANCH=main

# Registry (use OpenShift internal registry)
REGISTRY_TYPE=openshift-internal
REGISTRY_URL=image-registry.openshift-image-registry.svc:5000

# Application Settings
APP_NAME=saas-application
APP_IMAGE_NAME=saas-app
APP_PORT=3000
REPLICAS=3
```

## Step 2: Install OpenShift Operators

Install required operators (Tekton, ArgoCD, Cert Manager):

```bash
npm run setup
```

This will:
- Install OpenShift Pipelines (Tekton)
- Install OpenShift GitOps (ArgoCD)
- Install Cert Manager (if available)

**Note:** Operators take 5-10 minutes to fully install. You can check status in:
- OpenShift Console → Operators → Installed Operators

## Step 3: Verify Installation

### 3.1 Check Operators

In OpenShift Console:
1. Go to **Operators** → **Installed Operators**
2. Verify these operators are installed:
   - ✅ Red Hat OpenShift Pipelines
   - ✅ Red Hat OpenShift GitOps
   - ✅ cert-manager (optional)

### 3.2 Test Connection

```bash
# Using OpenShift CLI
oc login --token=YOUR_TOKEN --server=https://api.zps-mcsp1.cp.fyre.ibm.com:6443
oc project learning-workspace
oc get pods
```

## Step 4: Deploy Your Application

### 4.1 Run Deployment

```bash
npm run deploy
```

This will:
1. ✅ Initialize Git repository (local or remote)
2. ✅ Create Tekton pipeline resources
3. ✅ Trigger pipeline (build, test, scan, push image)
4. ✅ Update Git with Kubernetes manifests
5. ✅ Setup ArgoCD application
6. ✅ Deploy to OpenShift cluster
7. ✅ Verify deployment status

### 4.2 Monitor Deployment

**In OpenShift Console:**
1. Go to **Pipelines** → **Pipeline Runs**
2. Watch your pipeline execute
3. Go to **Workloads** → **Deployments**
4. See your application deploying

**Using CLI:**
```bash
# Watch pipeline runs
oc get pipelineruns -w

# Watch pods
oc get pods -w

# View logs
oc logs -f deployment/saas-application
```

## Step 5: Access Your Application

### 5.1 Create a Route (Expose Application)

In OpenShift Console:
1. Go to **Networking** → **Routes**
2. Click **Create Route**
3. Fill in:
   - Name: `saas-application`
   - Service: `saas-application`
   - Target Port: `80 → 3000`
   - Secure Route: ✅ (Enable TLS)
4. Click **Create**

Or using CLI:
```bash
oc expose service saas-application
oc get route saas-application
```

### 5.2 Access Application

```bash
# Get the route URL
oc get route saas-application -o jsonpath='{.spec.host}'

# Access in browser
curl https://$(oc get route saas-application -o jsonpath='{.spec.host}')
```

## Troubleshooting

### Issue: "Connection failed"

**Solution:**
1. Verify your token is valid (tokens expire after 24 hours)
2. Get a new token from OpenShift Console
3. Update `.env` file with new token

### Issue: "Operators not found"

**Solution:**
1. Wait 5-10 minutes for operators to install
2. Check operator status in OpenShift Console
3. Re-run: `npm run setup`

### Issue: "Pipeline fails"

**Solution:**
1. Check pipeline logs in OpenShift Console
2. Verify Dockerfile exists in `temp-repo/app/`
3. Check image registry permissions
4. View detailed logs: `oc logs -f <pipeline-pod-name>`

### Issue: "ArgoCD not syncing"

**Solution:**
1. Check if GitOps operator is installed
2. Verify Git repository is accessible
3. Check ArgoCD UI: `oc get route -n openshift-gitops`
4. Application will deploy directly if ArgoCD is unavailable

### Issue: "Pods not starting"

**Solution:**
1. Check pod logs: `oc logs <pod-name>`
2. Describe pod: `oc describe pod <pod-name>`
3. Check resource limits
4. Verify image was pushed successfully

## Useful Commands

```bash
# View all resources
oc get all

# View pipeline runs
oc get pipelineruns
oc describe pipelinerun <name>

# View deployments
oc get deployments
oc describe deployment saas-application

# View pods
oc get pods
oc logs -f <pod-name>

# View services
oc get services

# View routes
oc get routes

# View ArgoCD applications
oc get applications -n openshift-gitops

# Delete everything (cleanup)
oc delete deployment saas-application
oc delete service saas-application
oc delete route saas-application
oc delete pipelinerun --all
```

## Architecture

```
Developer
    ↓
[Git Commit] → Local/Remote Repository
    ↓
[Tekton Pipeline]
    ├─ Fetch Code
    ├─ Build Image (Buildah)
    ├─ Run Tests
    ├─ Security Scan (Trivy)
    └─ Push to Registry
    ↓
[Update Manifests] → Git Repository
    ↓
[ArgoCD GitOps]
    ├─ Detect Changes
    ├─ Sync Manifests
    └─ Deploy to Cluster
    ↓
[OpenShift Cluster]
    ├─ Deployment (3 replicas)
    ├─ Service (ClusterIP)
    ├─ Route (HTTPS)
    └─ Pods Running
```

## Next Steps

1. **Add CI/CD Webhooks**: Configure Git webhooks to trigger pipelines automatically
2. **Setup Monitoring**: Install Prometheus and Grafana
3. **Add Service Mesh**: Install Istio for advanced traffic management
4. **Multi-Cluster**: Use RHACM for multi-cluster deployments
5. **Auto-Scaling**: Configure HPA (Horizontal Pod Autoscaler)
6. **Backup**: Setup Velero for backup and disaster recovery

## Support

For issues or questions:
1. Check OpenShift Console logs
2. Review pipeline run details
3. Check pod events and logs
4. Verify operator status

## Resources

- [OpenShift Documentation](https://docs.openshift.com/)
- [Tekton Documentation](https://tekton.dev/docs/)
- [ArgoCD Documentation](https://argo-cd.readthedocs.io/)
- [OpenShift CLI Reference](https://docs.openshift.com/container-platform/latest/cli_reference/openshift_cli/getting-started-cli.html)