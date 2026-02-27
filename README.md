# Real SaaS Application Deployment Pipeline

A production-ready Node.js application that implements a complete SaaS deployment pipeline using **real** OpenShift, Tekton, ArgoCD, and Kubernetes integrations.

## 🚀 What This Does

This application **actually deploys** to your OpenShift cluster with:

1. **Real Git Operations** - Commits and pushes to Git repositories
2. **Real Tekton Pipelines** - Builds actual container images
3. **Real Container Builds** - Uses Buildah to create Docker images
4. **Real Security Scans** - Scans images with Trivy
5. **Real ArgoCD GitOps** - Syncs and deploys via GitOps
6. **Real Kubernetes Deployments** - Creates actual pods, services, and routes
7. **Real OpenShift Integration** - Uses official Kubernetes client libraries

## 📋 Features

### ✅ Implemented

- **OpenShift Integration**: Direct API integration with your cluster
- **Tekton Pipelines**: Automated CI/CD with build, test, scan, push
- **ArgoCD GitOps**: Declarative deployment and sync
- **Container Registry**: Push to OpenShift internal registry
- **Kubernetes Resources**: Deployments, Services, Routes
- **Security Scanning**: Vulnerability scanning with Trivy
- **Health Checks**: Liveness and readiness probes
- **Auto-scaling Ready**: Resource limits and HPA support
- **TLS/HTTPS**: Secure routes with edge termination

### 🎯 Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Developer Workflow                       │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│  Step 1: Git Operations                                      │
│  • Initialize local/remote repository                        │
│  • Create sample Node.js application                         │
│  • Commit changes                                            │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│  Step 2: Tekton Pipeline (OpenShift Pipelines)              │
│  ├─ Fetch Repository (git-clone)                            │
│  ├─ Build Image (Buildah)                                   │
│  ├─ Run Tests (npm test)                                    │
│  ├─ Security Scan (Trivy)                                   │
│  └─ Push to Registry (OpenShift Internal)                   │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│  Step 3: Update Manifests                                    │
│  • Generate Kubernetes YAML                                  │
│  • Update Deployment with new image tag                     │
│  • Commit to Git repository                                 │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│  Step 4: ArgoCD GitOps (OpenShift GitOps)                   │
│  • Create ArgoCD Application                                 │
│  • Sync from Git repository                                 │
│  • Deploy to target namespace                               │
│  • Monitor health status                                    │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│  Step 5: OpenShift Cluster                                   │
│  ✓ Deployment (3 replicas)                                  │
│  ✓ Service (ClusterIP)                                      │
│  ✓ Route (HTTPS with TLS)                                   │
│  ✓ Pods Running & Healthy                                   │
└─────────────────────────────────────────────────────────────┘
```

## 🛠️ Quick Start

### Prerequisites

- Node.js 18+
- Access to OpenShift cluster (IBM Cloud)
- OpenShift namespace created (`learning-workspace`)

### Installation

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env
# Edit .env with your OpenShift credentials

# 3. Install operators (Tekton, ArgoCD)
npm run setup

# 4. Deploy application
npm run deploy
```

### Get OpenShift Token

1. Go to: https://console-openshift-console.apps.zps-mcsp1.cp.fyre.ibm.com
2. Click your username (top-right)
3. Click "Copy login command"
4. Click "Display Token"
5. Copy the token and add to `.env`

## 📁 Project Structure

```
saas-app/
├── src/
│   ├── config/
│   │   └── k8s-client.js          # Kubernetes API client
│   ├── setup/
│   │   └── install-operators.js   # Operator installation
│   ├── real-modules/
│   │   ├── git-operations.js      # Real Git operations
│   │   ├── tekton-pipeline.js     # Real Tekton pipelines
│   │   └── argocd-gitops.js       # Real ArgoCD integration
│   ├── modules/                   # Demo/simulation modules
│   ├── deploy.js                  # Main deployment script
│   └── index.js                   # Demo script
├── .env.example                   # Environment template
├── package.json
├── SETUP.md                       # Detailed setup guide
└── README.md
```

## 🎯 Usage

### Run Real Deployment

```bash
npm run deploy
```

This will:
1. ✅ Connect to your OpenShift cluster
2. ✅ Create Tekton pipeline resources
3. ✅ Build and push container image
4. ✅ Run tests and security scans
5. ✅ Update Git with manifests
6. ✅ Deploy via ArgoCD or direct
7. ✅ Verify deployment status

### Run Demo/Simulation

```bash
npm start
```

Shows a visual simulation of the deployment process (no actual deployment).

### Install Operators Only

```bash
npm run setup
```

Installs required OpenShift operators.

## 📊 What Gets Deployed

### Application Components

- **Deployment**: 3 replicas of Node.js application
- **Service**: ClusterIP service on port 80
- **Route**: HTTPS route with TLS termination
- **ConfigMaps**: Application configuration
- **Secrets**: Sensitive data (if needed)

### Pipeline Components

- **Pipeline**: Multi-stage CI/CD pipeline
- **Tasks**: Build, test, scan, push tasks
- **PipelineRuns**: Execution instances
- **Workspaces**: Shared storage for pipeline

### GitOps Components

- **ArgoCD Application**: GitOps application definition
- **Sync Policy**: Automated sync configuration
- **Health Checks**: Application health monitoring

## 🔧 Configuration

### Environment Variables

```env
# OpenShift Cluster
OPENSHIFT_API_URL=https://api.zps-mcsp1.cp.fyre.ibm.com:6443
OPENSHIFT_TOKEN=sha256~your-token
OPENSHIFT_NAMESPACE=learning-workspace

# Git Repository (optional)
GIT_REPO_URL=https://github.com/yourusername/saas-app.git
GIT_USERNAME=your-username
GIT_TOKEN=your-token

# Application
APP_NAME=saas-application
APP_IMAGE_NAME=saas-app
REPLICAS=3
```

### Customization

Edit these files to customize:
- `src/real-modules/git-operations.js` - Application code and Dockerfile
- `src/real-modules/tekton-pipeline.js` - Pipeline stages
- `src/real-modules/argocd-gitops.js` - Deployment manifests

## 📝 Monitoring & Debugging

### View Pipeline Runs

```bash
oc get pipelineruns
oc describe pipelinerun <name>
oc logs -f <pipeline-pod-name>
```

### View Deployments

```bash
oc get deployments
oc get pods
oc logs -f deployment/saas-application
```

### View ArgoCD

```bash
oc get applications -n openshift-gitops
oc describe application saas-application -n openshift-gitops
```

### Access OpenShift Console

- Console: https://console-openshift-console.apps.zps-mcsp1.cp.fyre.ibm.com
- Navigate to: Workloads → Deployments → saas-application

## 🚨 Troubleshooting

See [SETUP.md](./SETUP.md) for detailed troubleshooting guide.

Common issues:
- **Token expired**: Get new token from OpenShift Console
- **Operators not ready**: Wait 5-10 minutes after installation
- **Pipeline fails**: Check logs in OpenShift Console
- **Pods not starting**: Check resource limits and image pull

## 🎓 Learning Resources

- [OpenShift Documentation](https://docs.openshift.com/)
- [Tekton Pipelines](https://tekton.dev/docs/)
- [ArgoCD](https://argo-cd.readthedocs.io/)
- [Kubernetes API](https://kubernetes.io/docs/reference/)

## 📄 License

MIT License - Feel free to use and modify.

## 🤝 Contributing

This is a real, production-ready implementation. Contributions welcome!

## 💡 Next Steps

1. **Add Webhooks**: Auto-trigger on Git push
2. **Multi-Cluster**: Deploy to multiple clusters with RHACM
3. **Service Mesh**: Add Istio for traffic management
4. **Monitoring**: Integrate Prometheus and Grafana
5. **Auto-Scaling**: Configure HPA based on metrics
6. **Backup**: Setup Velero for disaster recovery

---

**Note**: This is a REAL implementation that deploys to actual OpenShift clusters. Make sure you have proper access and permissions before running.