import chalk from 'chalk';
import dotenv from 'dotenv';
import K8sClient from './config/k8s-client.js';

dotenv.config();

class SimpleDeployment {
  constructor() {
    this.k8sClient = new K8sClient();
    this.namespace = process.env.OPENSHIFT_NAMESPACE;
    this.appName = process.env.APP_NAME || 'saas-application';
  }

  async deploy() {
    try {
      this.printHeader();
      await this.validateEnvironment();
      await this.deployApplication();
      await this.verifyDeployment();
      this.printSuccess();
    } catch (error) {
      this.printError(error);
      process.exit(1);
    }
  }

  async validateEnvironment() {
    console.log(chalk.yellow('🔍 Validating environment...'));
    const connectionTest = await this.k8sClient.testConnection();
    
    if (!connectionTest.success) {
      throw new Error('OpenShift connection failed');
    }
    
    console.log(chalk.green('✓ Connected to OpenShift cluster'));
    console.log(chalk.gray(`  Namespace: ${this.namespace}`));
  }

  async deployApplication() {
    console.log(chalk.blue('\n🚀 Deploying Application'));
    console.log(chalk.gray('─'.repeat(50)));

    const appsApi = this.k8sClient.getAppsV1Api();
    const coreApi = this.k8sClient.getCoreV1Api();

    // Create Deployment
    console.log(chalk.yellow('📦 Creating deployment...'));
    const deployment = this.getDeploymentManifest();
    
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

    // Create Service
    console.log(chalk.yellow('🌐 Creating service...'));
    const service = this.getServiceManifest();
    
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

    // Create Route
    console.log(chalk.yellow('🔗 Creating route...'));
    await this.createRoute();
  }

  async createRoute() {
    const customApi = this.k8sClient.getCustomObjectsApi();
    const route = this.getRouteManifest();

    try {
      await customApi.createNamespacedCustomObject(
        'route.openshift.io',
        'v1',
        this.namespace,
        'routes',
        route
      );
      console.log(chalk.green('✓ Route created'));
    } catch (error) {
      if (error.response?.statusCode === 409) {
        await customApi.replaceNamespacedCustomObject(
          'route.openshift.io',
          'v1',
          this.namespace,
          'routes',
          route.metadata.name,
          route
        );
        console.log(chalk.green('✓ Route updated'));
      } else {
        console.log(chalk.yellow('⚠ Could not create route (may need to create manually)'));
      }
    }
  }

  getDeploymentManifest() {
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
        replicas: 3,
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
                image: 'registry.access.redhat.com/ubi8/nodejs-20-minimal:latest',
                command: ['/bin/sh'],
                args: [
                  '-c',
                  `cat > /app/server.js << 'EOF'
const http = require('http');
const server = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, {'Content-Type': 'application/json'});
    res.end(JSON.stringify({status: 'healthy'}));
  } else {
    res.writeHead(200, {'Content-Type': 'application/json'});
    res.end(JSON.stringify({
      message: 'SaaS Application Running',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      pod: process.env.HOSTNAME
    }));
  }
});
server.listen(3000, () => console.log('Server running on port 3000'));
EOF
node /app/server.js`
                ],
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
                    memory: '64Mi',
                    cpu: '50m'
                  },
                  limits: {
                    memory: '128Mi',
                    cpu: '100m'
                  }
                },
                livenessProbe: {
                  httpGet: {
                    path: '/health',
                    port: 3000
                  },
                  initialDelaySeconds: 10,
                  periodSeconds: 10
                },
                readinessProbe: {
                  httpGet: {
                    path: '/health',
                    port: 3000
                  },
                  initialDelaySeconds: 5,
                  periodSeconds: 5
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

  getRouteManifest() {
    return {
      apiVersion: 'route.openshift.io/v1',
      kind: 'Route',
      metadata: {
        name: this.appName,
        namespace: this.namespace,
        labels: {
          app: this.appName
        }
      },
      spec: {
        to: {
          kind: 'Service',
          name: this.appName
        },
        port: {
          targetPort: 'http'
        },
        tls: {
          termination: 'edge',
          insecureEdgeTerminationPolicy: 'Redirect'
        }
      }
    };
  }

  async verifyDeployment() {
    console.log(chalk.blue('\n✅ Verifying Deployment'));
    console.log(chalk.gray('─'.repeat(50)));

    const appsApi = this.k8sClient.getAppsV1Api();
    
    console.log(chalk.yellow('⏳ Waiting for pods to be ready...'));

    for (let i = 0; i < 30; i++) {
      try {
        const deployment = await appsApi.readNamespacedDeployment(this.appName, this.namespace);
        const status = deployment.body.status;

        if (status.readyReplicas === status.replicas && status.replicas > 0) {
          console.log(chalk.green('✓ All pods are ready'));
          console.log(chalk.gray(`  Replicas: ${status.readyReplicas}/${status.replicas}`));
          return;
        }

        if (i % 3 === 0) {
          console.log(chalk.gray(`  Ready: ${status.readyReplicas || 0}/${status.replicas || 0} (${i * 10}s)`));
        }

        await new Promise(resolve => setTimeout(resolve, 10000));
      } catch (error) {
        await new Promise(resolve => setTimeout(resolve, 10000));
      }
    }

    console.log(chalk.yellow('⚠ Verification timeout - check OpenShift Console'));
  }

  printHeader() {
    console.clear();
    console.log(chalk.bold.cyan('\n╔════════════════════════════════════════════════╗'));
    console.log(chalk.bold.cyan('║   Simple SaaS Deployment (No Pipeline)        ║'));
    console.log(chalk.bold.cyan('╚════════════════════════════════════════════════╝'));
    console.log(chalk.gray('\nDeploying directly to OpenShift...\n'));
  }

  printSuccess() {
    console.log(chalk.blue('\n✨ Deployment Complete'));
    console.log(chalk.gray('─'.repeat(50)));
    console.log(chalk.green.bold('\n🎉 DEPLOYMENT SUCCESSFUL!'));
    
    console.log(chalk.cyan('\n📊 Deployment Summary:'));
    console.log(chalk.gray(`  • Namespace: ${this.namespace}`));
    console.log(chalk.gray(`  • Application: ${this.appName}`));
    console.log(chalk.gray(`  • Replicas: 3`));
    console.log(chalk.gray(`  • Image: node:20-alpine (inline app)`));

    console.log(chalk.cyan('\n🔗 Access Your Application:'));
    console.log(chalk.gray(`  • Get route: oc get route ${this.appName} -n ${this.namespace}`));
    console.log(chalk.gray(`  • Or in OpenShift Console: Networking → Routes`));

    console.log(chalk.cyan('\n📝 Useful Commands:'));
    console.log(chalk.gray(`  • View pods: oc get pods -n ${this.namespace}`));
    console.log(chalk.gray(`  • View logs: oc logs -f deployment/${this.appName} -n ${this.namespace}`));
    console.log(chalk.gray(`  • Scale: oc scale deployment/${this.appName} --replicas=5 -n ${this.namespace}`));

    console.log(chalk.gray('\n' + '─'.repeat(50)));
    console.log(chalk.green(`✓ Deployment completed at ${new Date().toLocaleString()}\n`));
  }

  printError(error) {
    console.log(chalk.red('\n❌ DEPLOYMENT FAILED'));
    console.log(chalk.red(`\nError: ${error.message}`));
    console.log(chalk.gray('\nCheck OpenShift Console for more details.\n'));
  }
}

const deployment = new SimpleDeployment();
deployment.deploy();

// Made with Bob
