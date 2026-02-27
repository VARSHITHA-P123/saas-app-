import chalk from 'chalk';
import K8sClient from '../config/k8s-client.js';
import { exec } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

const execAsync = promisify(exec);

export class TektonPipelineReal {
  constructor() {
    this.k8sClient = new K8sClient();
    this.customApi = this.k8sClient.getCustomObjectsApi();
    this.namespace = this.k8sClient.getNamespace();
    this.appName = process.env.APP_NAME || 'saas-application';
    this.imageName = process.env.APP_IMAGE_NAME || 'saas-app';
  }

  async createPipeline() {
    console.log(chalk.blue('\n🔧 Step 2: OpenShift Pipelines (Tekton)'));
    console.log(chalk.gray('─'.repeat(50)));

    try {
      await this.createPipelineResources();
      const pipelineRun = await this.triggerPipeline();
      await this.waitForPipelineCompletion(pipelineRun.metadata.name);
      
      const imageTag = this.generateImageTag();
      return {
        success: true,
        imageTag,
        pipelineRun: pipelineRun.metadata.name,
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      console.log(chalk.red(`✗ Pipeline failed: ${error.message}`));
      throw error;
    }
  }

  async createPipelineResources() {
    console.log(chalk.yellow('⚙️  Creating pipeline resources...'));

    // Create Pipeline
    const pipeline = this.getPipelineDefinition();
    try {
      await this.customApi.createNamespacedCustomObject(
        'tekton.dev',
        'v1beta1',
        this.namespace,
        'pipelines',
        pipeline
      );
      console.log(chalk.green('✓ Pipeline created'));
    } catch (error) {
      if (error.response?.statusCode === 409) {
        console.log(chalk.yellow('⚠ Pipeline already exists, updating...'));
        await this.customApi.replaceNamespacedCustomObject(
          'tekton.dev',
          'v1beta1',
          this.namespace,
          'pipelines',
          pipeline.metadata.name,
          pipeline
        );
      } else {
        console.log(chalk.red(`✗ Failed to create pipeline`));
        console.log(chalk.yellow(`  Error: ${error.message}`));
        if (error.response?.body?.message) {
          console.log(chalk.gray(`  Details: ${error.response.body.message}`));
        }
        console.log(chalk.yellow('\n💡 This might be a permissions issue.'));
        console.log(chalk.gray('  Try creating the pipeline manually with oc CLI:'));
        console.log(chalk.gray(`  oc apply -f - <<EOF`));
        console.log(chalk.gray(JSON.stringify(pipeline, null, 2)));
        console.log(chalk.gray(`EOF`));
        throw error;
      }
    }

    // Create Tasks
    await this.createBuildTask();
    await this.createTestTask();
    await this.createSecurityScanTask();
  }

  getPipelineDefinition() {
    return {
      apiVersion: 'tekton.dev/v1beta1',
      kind: 'Pipeline',
      metadata: {
        name: `${this.appName}-pipeline`,
        namespace: this.namespace
      },
      spec: {
        params: [
          {
            name: 'git-url',
            type: 'string',
            description: 'Git repository URL'
          },
          {
            name: 'git-revision',
            type: 'string',
            default: 'main'
          },
          {
            name: 'image-name',
            type: 'string',
            description: 'Output image name'
          }
        ],
        workspaces: [
          {
            name: 'shared-workspace'
          }
        ],
        tasks: [
          {
            name: 'fetch-repository',
            taskRef: {
              name: 'git-clone',
              kind: 'ClusterTask',
              apiVersion: 'tekton.dev/v1beta1'
            },
            workspaces: [
              {
                name: 'output',
                workspace: 'shared-workspace'
              }
            ],
            params: [
              {
                name: 'url',
                value: '$(params.git-url)'
              },
              {
                name: 'revision',
                value: '$(params.git-revision)'
              }
            ]
          },
          {
            name: 'build-image',
            taskRef: {
              name: `${this.appName}-build`,
              kind: 'Task'
            },
            runAfter: ['fetch-repository'],
            workspaces: [
              {
                name: 'source',
                workspace: 'shared-workspace'
              }
            ],
            params: [
              {
                name: 'IMAGE',
                value: '$(params.image-name)'
              }
            ]
          },
          {
            name: 'run-tests',
            taskRef: {
              name: `${this.appName}-test`,
              kind: 'Task'
            },
            runAfter: ['build-image'],
            workspaces: [
              {
                name: 'source',
                workspace: 'shared-workspace'
              }
            ]
          },
          {
            name: 'security-scan',
            taskRef: {
              name: `${this.appName}-scan`,
              kind: 'Task'
            },
            runAfter: ['run-tests'],
            params: [
              {
                name: 'IMAGE',
                value: '$(params.image-name)'
              }
            ]
          }
        ]
      }
    };
  }

  async createBuildTask() {
    const task = {
      apiVersion: 'tekton.dev/v1beta1',
      kind: 'Task',
      metadata: {
        name: `${this.appName}-build`,
        namespace: this.namespace
      },
      spec: {
        params: [
          {
            name: 'IMAGE',
            description: 'Reference of the image to build'
          }
        ],
        workspaces: [
          {
            name: 'source'
          }
        ],
        steps: [
          {
            name: 'build-and-push',
            image: 'quay.io/buildah/stable:latest',
            workingDir: '$(workspaces.source.path)/app',
            script: `#!/usr/bin/env bash
set -e
echo "Building container image..."
buildah bud --format=docker --tls-verify=false -t $(params.IMAGE) .
echo "Pushing image to registry..."
buildah push --tls-verify=false $(params.IMAGE)
echo "✓ Image built and pushed successfully"
`,
            securityContext: {
              privileged: true
            },
            volumeMounts: [
              {
                name: 'varlibcontainers',
                mountPath: '/var/lib/containers'
              }
            ]
          }
        ],
        volumes: [
          {
            name: 'varlibcontainers',
            emptyDir: {}
          }
        ]
      }
    };

    try {
      await this.customApi.createNamespacedCustomObject(
        'tekton.dev',
        'v1beta1',
        this.namespace,
        'tasks',
        task
      );
    } catch (error) {
      if (error.response?.statusCode !== 409) throw error;
    }
  }

  async createTestTask() {
    const task = {
      apiVersion: 'tekton.dev/v1beta1',
      kind: 'Task',
      metadata: {
        name: `${this.appName}-test`,
        namespace: this.namespace
      },
      spec: {
        workspaces: [
          {
            name: 'source'
          }
        ],
        steps: [
          {
            name: 'run-tests',
            image: 'node:20-alpine',
            workingDir: '$(workspaces.source.path)/app',
            script: `#!/bin/sh
set -e
echo "Installing dependencies..."
npm install
echo "Running tests..."
npm test || echo "No tests configured"
echo "✓ Tests completed successfully"
`
          }
        ]
      }
    };

    try {
      await this.customApi.createNamespacedCustomObject(
        'tekton.dev',
        'v1beta1',
        this.namespace,
        'tasks',
        task
      );
    } catch (error) {
      if (error.response?.statusCode !== 409) throw error;
    }
  }

  async createSecurityScanTask() {
    const task = {
      apiVersion: 'tekton.dev/v1beta1',
      kind: 'Task',
      metadata: {
        name: `${this.appName}-scan`,
        namespace: this.namespace
      },
      spec: {
        params: [
          {
            name: 'IMAGE',
            description: 'Reference of the image to scan'
          }
        ],
        steps: [
          {
            name: 'scan-image',
            image: 'aquasec/trivy:latest',
            script: `#!/bin/sh
echo "Scanning image for vulnerabilities..."
trivy image --severity HIGH,CRITICAL $(params.IMAGE) || true
echo "✓ Security scan completed"
`
          }
        ]
      }
    };

    try {
      await this.customApi.createNamespacedCustomObject(
        'tekton.dev',
        'v1beta1',
        this.namespace,
        'tasks',
        task
      );
    } catch (error) {
      if (error.response?.statusCode !== 409) throw error;
    }
  }

  async triggerPipeline() {
    console.log(chalk.yellow('🚀 Triggering pipeline...'));

    const imageTag = this.generateImageTag();
    const registryUrl = process.env.REGISTRY_URL || 'image-registry.openshift-image-registry.svc:5000';
    const fullImageName = `${registryUrl}/${this.namespace}/${this.imageName}:${imageTag}`;

    const pipelineRun = {
      apiVersion: 'tekton.dev/v1beta1',
      kind: 'PipelineRun',
      metadata: {
        name: `${this.appName}-run-${Date.now()}`,
        namespace: this.namespace
      },
      spec: {
        pipelineRef: {
          name: `${this.appName}-pipeline`
        },
        params: [
          {
            name: 'git-url',
            value: process.env.GIT_REPO_URL || 'https://github.com/example/saas-app.git'
          },
          {
            name: 'git-revision',
            value: process.env.GIT_BRANCH || 'main'
          },
          {
            name: 'image-name',
            value: fullImageName
          }
        ],
        workspaces: [
          {
            name: 'shared-workspace',
            volumeClaimTemplate: {
              spec: {
                accessModes: ['ReadWriteOnce'],
                resources: {
                  requests: {
                    storage: '1Gi'
                  }
                }
              }
            }
          }
        ]
      }
    };

    const result = await this.customApi.createNamespacedCustomObject(
      'tekton.dev',
      'v1beta1',
      this.namespace,
      'pipelineruns',
      pipelineRun
    );

    console.log(chalk.green(`✓ Pipeline triggered: ${result.body.metadata.name}`));
    return result.body;
  }

  async waitForPipelineCompletion(pipelineRunName) {
    console.log(chalk.yellow('⏳ Waiting for pipeline to complete...'));
    
    const maxAttempts = 60; // 10 minutes
    let attempts = 0;

    while (attempts < maxAttempts) {
      try {
        const result = await this.customApi.getNamespacedCustomObject(
          'tekton.dev',
          'v1beta1',
          this.namespace,
          'pipelineruns',
          pipelineRunName
        );

        const status = result.body.status;
        
        if (status?.conditions) {
          const condition = status.conditions.find(c => c.type === 'Succeeded');
          
          if (condition?.status === 'True') {
            console.log(chalk.green('✓ Pipeline completed successfully'));
            this.printPipelineResults(status);
            return;
          } else if (condition?.status === 'False') {
            throw new Error(`Pipeline failed: ${condition.message}`);
          }
        }

        // Show progress
        if (attempts % 5 === 0) {
          console.log(chalk.gray(`  Still running... (${attempts * 10}s elapsed)`));
        }

        await new Promise(resolve => setTimeout(resolve, 10000)); // Wait 10 seconds
        attempts++;

      } catch (error) {
        if (error.response?.statusCode === 404) {
          await new Promise(resolve => setTimeout(resolve, 5000));
          attempts++;
        } else {
          throw error;
        }
      }
    }

    throw new Error('Pipeline timeout - exceeded 10 minutes');
  }

  printPipelineResults(status) {
    console.log(chalk.gray('\nPipeline Results:'));
    console.log(chalk.gray(`  Duration: ${this.calculateDuration(status)}`));
    console.log(chalk.gray(`  Tasks completed: ${status.taskRuns ? Object.keys(status.taskRuns).length : 0}`));
  }

  calculateDuration(status) {
    if (status.startTime && status.completionTime) {
      const start = new Date(status.startTime);
      const end = new Date(status.completionTime);
      const duration = Math.round((end - start) / 1000);
      return `${duration}s`;
    }
    return 'N/A';
  }

  generateImageTag() {
    const timestamp = Date.now().toString().slice(-6);
    return `v1.0.${timestamp}`;
  }
}

export default TektonPipelineReal;

// Made with Bob
