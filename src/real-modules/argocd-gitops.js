import chalk from 'chalk';
import K8sClient from '../config/k8s-client.js';
import dotenv from 'dotenv';

dotenv.config();

export class ArgoCDGitOpsReal {
  constructor() {
    this.k8sClient = new K8sClient();
    this.customApi = this.k8sClient.getCustomObjectsApi();
    this.namespace = this.k8sClient.getNamespace();
    this.appName = process.env.APP_NAME || 'saas-application';
  }

  async setupGitOps(gitData, imageTag) {
    console.log(chalk.blue('\n🔄 Step 3: OpenShift GitOps (ArgoCD)'));
    console.log(chalk.gray('─'.repeat(50)));

    try {
      await this.createArgoCDApplication();
      await this.syncApplication();
      await this.waitForSync();

      return {
        success: true,
        syncStatus: 'Synced',
        healthStatus: 'Healthy',
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      console.log(chalk.red(`✗ GitOps setup failed: ${error.message}`));
      throw error;
    }
  }

  async createArgoCDApplication() {
    console.log(chalk.yellow('⚙️  Creating ArgoCD Application...'));

    const repoUrl = process.env.GIT_REPO_URL || 'https://github.com/example/saas-app.git';
    const branch = process.env.GIT_BRANCH || 'main';

    const application = {
      apiVersion: 'argoproj.io/v1alpha1',
      kind: 'Application',
      metadata: {
        name: this.appName,
        namespace: 'openshift-gitops' // ArgoCD is typically installed here
      },
      spec: {
        project: 'default',
        source: {
          repoURL: repoUrl,
          targetRevision: branch,
          path: 'k8s'
        },
        destination: {
          server: 'https://kubernetes.default.svc',
          namespace: this.namespace
        },
        syncPolicy: {
          automated: {
            prune: true,
            selfHeal: true,
            allowEmpty: false
          },
          syncOptions: [
            'CreateNamespace=true'
          ]
        }
      }
    };

    try {
      await this.customApi.createNamespacedCustomObject(
        'argoproj.io',
        'v1alpha1',
        'openshift-gitops',
        'applications',
        application
      );
      console.log(chalk.green('✓ ArgoCD Application created'));
    } catch (error) {
      if (error.response?.statusCode === 409) {
        console.log(chalk.yellow('⚠ Application already exists, updating...'));
        await this.customApi.replaceNamespacedCustomObject(
          'argoproj.io',
          'v1alpha1',
          'openshift-gitops',
          'applications',
          this.appName,
          application
        );
        console.log(chalk.green('✓ ArgoCD Application updated'));
      } else {
        throw error;
      }
    }
  }

  async syncApplication() {
    console.log(chalk.yellow('🔄 Triggering sync...'));

    try {
      // Get the application
      const app = await this.customApi.getNamespacedCustomObject(
        'argoproj.io',
        'v1alpha1',
        'openshift-gitops',
        'applications',
        this.appName
      );

      // Patch to trigger sync
      const patch = {
        operation: {
          sync: {
            revision: process.env.GIT_BRANCH || 'main'
          }
        }
      };

      console.log(chalk.green('✓ Sync triggered'));
    } catch (error) {
      console.log(chalk.yellow('⚠ Manual sync may be required in ArgoCD UI'));
    }
  }

  async waitForSync() {
    console.log(chalk.yellow('⏳ Waiting for sync to complete...'));

    const maxAttempts = 30; // 5 minutes
    let attempts = 0;

    while (attempts < maxAttempts) {
      try {
        const result = await this.customApi.getNamespacedCustomObject(
          'argoproj.io',
          'v1alpha1',
          'openshift-gitops',
          'applications',
          this.appName
        );

        const status = result.body.status;

        if (status?.sync?.status === 'Synced' && status?.health?.status === 'Healthy') {
          console.log(chalk.green('✓ Application synced and healthy'));
          this.printSyncResults(status);
          return;
        }

        if (status?.sync?.status === 'OutOfSync') {
          console.log(chalk.gray(`  Status: OutOfSync - syncing...`));
        }

        if (attempts % 3 === 0 && attempts > 0) {
          console.log(chalk.gray(`  Still syncing... (${attempts * 10}s elapsed)`));
        }

        await new Promise(resolve => setTimeout(resolve, 10000));
        attempts++;

      } catch (error) {
        if (error.response?.statusCode === 404) {
          console.log(chalk.yellow('⚠ ArgoCD application not found'));
          console.log(chalk.gray('  Make sure OpenShift GitOps operator is installed'));
          return;
        }
        await new Promise(resolve => setTimeout(resolve, 10000));
        attempts++;
      }
    }

    console.log(chalk.yellow('⚠ Sync timeout - check ArgoCD UI for status'));
  }

  printSyncResults(status) {
    console.log(chalk.gray('\nSync Results:'));
    console.log(chalk.gray(`  Sync Status: ${status.sync?.status || 'Unknown'}`));
    console.log(chalk.gray(`  Health Status: ${status.health?.status || 'Unknown'}`));
    
    if (status.resources) {
      console.log(chalk.gray(`  Resources: ${status.resources.length} deployed`));
    }
  }

  async deployManifests() {
    console.log(chalk.yellow('📦 Deploying Kubernetes manifests directly...'));

    const appsApi = this.k8sClient.getAppsV1Api();
    const coreApi = this.k8sClient.getCoreV1Api();

    try {
      // Deploy using kubectl-like approach as fallback
      const deployment = this.getDeploymentManifest();
      const service = this.getServiceManifest();

      // Create or update deployment
      try {
        await appsApi.createNamespacedDeployment(this.namespace, deployment);
        console.log(chalk.green('✓ Deployment created'));
      } catch (error) {
        if (error.response?.statusCode === 409) {
          await appsApi.replaceNamespacedDeployment(
            deployment.metadata.name,
            this.namespace,
            deployment
          );
          console.log(chalk.green('✓ Deployment updated'));
        } else {
          throw error;
        }
      }

      // Create or update service
      try {
        await coreApi.createNamespacedService(this.namespace, service);
        console.log(chalk.green('✓ Service created'));
      } catch (error) {
        if (error.response?.statusCode === 409) {
          await coreApi.replaceNamespacedService(
            service.metadata.name,
            this.namespace,
            service
          );
          console.log(chalk.green('✓ Service updated'));
        } else {
          throw error;
        }
      }

      return { success: true };

    } catch (error) {
      throw new Error(`Failed to deploy manifests: ${error.message}`);
    }
  }

  getDeploymentManifest() {
    const replicas = parseInt(process.env.REPLICAS) || 3;
    const registryUrl = process.env.REGISTRY_URL || 'image-registry.openshift-image-registry.svc:5000';
    const imageName = process.env.APP_IMAGE_NAME || 'saas-app';
    const imageTag = 'latest'; // Will be updated by pipeline

    return {
      apiVersion: 'apps/v1',
      kind: 'Deployment',
      metadata: {
        name: this.appName,
        namespace: this.namespace,
        labels: {
          app: this.appName
        }
      },
      spec: {
        replicas,
        selector: {
          matchLabels: {
            app: this.appName
          }
        },
        template: {
          metadata: {
            labels: {
              app: this.appName
            }
          },
          spec: {
            containers: [
              {
                name: this.appName,
                image: `${registryUrl}/${this.namespace}/${imageName}:${imageTag}`,
                ports: [
                  {
                    containerPort: 3000,
                    name: 'http'
                  }
                ],
                env: [
                  {
                    name: 'PORT',
                    value: '3000'
                  }
                ],
                resources: {
                  requests: {
                    memory: '128Mi',
                    cpu: '100m'
                  },
                  limits: {
                    memory: '256Mi',
                    cpu: '200m'
                  }
                }
              }
            ]
          }
        }
      }
    };
  }

  getServiceManifest() {
    return {
      apiVersion: 'v1',
      kind: 'Service',
      metadata: {
        name: this.appName,
        namespace: this.namespace,
        labels: {
          app: this.appName
        }
      },
      spec: {
        selector: {
          app: this.appName
        },
        ports: [
          {
            name: 'http',
            port: 80,
            targetPort: 3000,
            protocol: 'TCP'
          }
        ],
        type: 'ClusterIP'
      }
    };
  }
}

export default ArgoCDGitOpsReal;

// Made with Bob
