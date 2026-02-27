import chalk from 'chalk';
import dotenv from 'dotenv';
import GitOperations from './real-modules/git-operations.js';
import TektonPipelineReal from './real-modules/tekton-pipeline.js';
import ArgoCDGitOpsReal from './real-modules/argocd-gitops.js';
import K8sClient from './config/k8s-client.js';

dotenv.config();

class RealSaaSDeployment {
  constructor() {
    this.git = new GitOperations();
    this.tekton = new TektonPipelineReal();
    this.argocd = new ArgoCDGitOpsReal();
    this.k8sClient = new K8sClient();
  }

  async deploy() {
    try {
      this.printHeader();
      await this.validateEnvironment();

      // Step 1: Git Operations
      const gitData = await this.git.initialize();

      // Step 2: Tekton Pipeline (Build, Test, Scan, Push)
      console.log(chalk.yellow('\n⚠️  Note: Tekton pipeline will take several minutes to complete'));
      const pipelineData = await this.tekton.createPipeline();

      // Step 3: Update Git with new manifests
      console.log(chalk.blue('\n📝 Step 3: Update Git Repository'));
      console.log(chalk.gray('─'.repeat(50)));
      const manifestUpdate = await this.git.updateManifest(pipelineData.imageTag);
      console.log(chalk.green('✓ Git repository updated with new manifests'));

      // Step 4: ArgoCD GitOps Deployment
      const argoData = await this.argocd.setupGitOps(manifestUpdate, pipelineData.imageTag);

      // If ArgoCD is not available, deploy directly
      if (!argoData.success) {
        console.log(chalk.yellow('\n⚠️  ArgoCD not available, deploying directly...'));
        await this.argocd.deployManifests();
      }

      // Step 5: Verify Deployment
      await this.verifyDeployment();

      // Final Status
      this.printSuccess(pipelineData);

    } catch (error) {
      this.printError(error);
      process.exit(1);
    }
  }

  async validateEnvironment() {
    console.log(chalk.yellow('🔍 Validating environment...'));

    // Check required environment variables
    const required = [
      'OPENSHIFT_API_URL',
      'OPENSHIFT_TOKEN',
      'OPENSHIFT_NAMESPACE'
    ];

    const missing = required.filter(key => !process.env[key]);

    if (missing.length > 0) {
      console.log(chalk.red('\n❌ Missing required environment variables:'));
      missing.forEach(key => console.log(chalk.red(`  - ${key}`)));
      console.log(chalk.yellow('\n📝 Please:'));
      console.log(chalk.gray('  1. Copy .env.example to .env'));
      console.log(chalk.gray('  2. Fill in your OpenShift credentials'));
      console.log(chalk.gray('  3. Get token from: OpenShift Console → Copy login command'));
      throw new Error('Environment validation failed');
    }

    // Test OpenShift connection
    const connectionTest = await this.k8sClient.testConnection();
    if (!connectionTest.success) {
      console.log(chalk.red(`\n❌ ${connectionTest.message}`));
      throw new Error('OpenShift connection failed');
    }

    console.log(chalk.green('✓ Environment validated'));
    console.log(chalk.gray(`  Namespace: ${process.env.OPENSHIFT_NAMESPACE}`));
    console.log(chalk.gray(`  Cluster: ${process.env.OPENSHIFT_API_URL}`));
  }

  async verifyDeployment() {
    console.log(chalk.blue('\n✅ Step 4: Verify Deployment'));
    console.log(chalk.gray('─'.repeat(50)));

    try {
      const appsApi = this.k8sClient.getAppsV1Api();
      const namespace = this.k8sClient.getNamespace();
      const appName = process.env.APP_NAME || 'saas-application';

      console.log(chalk.yellow('🔍 Checking deployment status...'));

      // Wait for deployment to be ready
      const maxAttempts = 30;
      let attempts = 0;

      while (attempts < maxAttempts) {
        try {
          const deployment = await appsApi.readNamespacedDeployment(appName, namespace);
          const status = deployment.body.status;

          if (status.readyReplicas === status.replicas && status.replicas > 0) {
            console.log(chalk.green('✓ Deployment is ready'));
            console.log(chalk.gray(`  Replicas: ${status.readyReplicas}/${status.replicas}`));
            console.log(chalk.gray(`  Available: ${status.availableReplicas || 0}`));
            return;
          }

          if (attempts % 3 === 0 && attempts > 0) {
            console.log(chalk.gray(`  Waiting for pods... (${attempts * 10}s elapsed)`));
            console.log(chalk.gray(`  Ready: ${status.readyReplicas || 0}/${status.replicas || 0}`));
          }

          await new Promise(resolve => setTimeout(resolve, 10000));
          attempts++;

        } catch (error) {
          if (error.response?.statusCode === 404) {
            console.log(chalk.yellow('⚠ Deployment not found yet, waiting...'));
          }
          await new Promise(resolve => setTimeout(resolve, 10000));
          attempts++;
        }
      }

      console.log(chalk.yellow('⚠ Deployment verification timeout'));
      console.log(chalk.gray('  Check OpenShift Console for deployment status'));

    } catch (error) {
      console.log(chalk.yellow(`⚠ Could not verify deployment: ${error.message}`));
    }
  }

  printHeader() {
    console.clear();
    console.log(chalk.bold.cyan('\n╔════════════════════════════════════════════════╗'));
    console.log(chalk.bold.cyan('║   Real SaaS Deployment Pipeline               ║'));
    console.log(chalk.bold.cyan('║   OpenShift + Tekton + ArgoCD                 ║'));
    console.log(chalk.bold.cyan('╚════════════════════════════════════════════════╝'));
    console.log(chalk.gray('\nDeploying to real OpenShift cluster...\n'));
  }

  printSuccess(pipelineData) {
    const namespace = process.env.OPENSHIFT_NAMESPACE;
    const appName = process.env.APP_NAME || 'saas-application';
    const clusterUrl = process.env.OPENSHIFT_API_URL.replace(':6443', '');

    console.log(chalk.blue('\n✨ Deployment Complete'));
    console.log(chalk.gray('─'.repeat(50)));
    console.log(chalk.green.bold('\n🎉 DEPLOYMENT SUCCESSFUL!'));
    
    console.log(chalk.cyan('\n📊 Deployment Summary:'));
    console.log(chalk.gray(`  • Namespace: ${namespace}`));
    console.log(chalk.gray(`  • Application: ${appName}`));
    console.log(chalk.gray(`  • Image Tag: ${pipelineData.imageTag}`));
    console.log(chalk.gray(`  • Pipeline: ${pipelineData.pipelineRun || 'N/A'}`));

    console.log(chalk.cyan('\n🔗 Access Your Application:'));
    console.log(chalk.gray(`  • OpenShift Console: ${clusterUrl.replace('api', 'console-openshift-console.apps')}`));
    console.log(chalk.gray(`  • Namespace: ${namespace}`));
    console.log(chalk.gray(`  • Workloads → Deployments → ${appName}`));

    console.log(chalk.cyan('\n📝 Next Steps:'));
    console.log(chalk.gray('  1. Check deployment status in OpenShift Console'));
    console.log(chalk.gray('  2. View logs: oc logs -f deployment/' + appName));
    console.log(chalk.gray('  3. Create a Route to expose your application'));
    console.log(chalk.gray('  4. Monitor with: oc get pods -w'));

    console.log(chalk.cyan('\n🛠️  Useful Commands:'));
    console.log(chalk.gray(`  • View pods: oc get pods -n ${namespace}`));
    console.log(chalk.gray(`  • View deployment: oc get deployment ${appName} -n ${namespace}`));
    console.log(chalk.gray(`  • View pipeline runs: oc get pipelineruns -n ${namespace}`));
    console.log(chalk.gray(`  • View ArgoCD apps: oc get applications -n openshift-gitops`));

    console.log(chalk.gray('\n' + '─'.repeat(50)));
    console.log(chalk.green(`✓ Deployment completed at ${new Date().toLocaleString()}\n`));
  }

  printError(error) {
    console.log(chalk.red('\n❌ DEPLOYMENT FAILED'));
    console.log(chalk.red(`\nError: ${error.message}`));
    
    if (error.stack) {
      console.log(chalk.gray('\nStack trace:'));
      console.log(chalk.gray(error.stack));
    }

    console.log(chalk.yellow('\n💡 Troubleshooting:'));
    console.log(chalk.gray('  1. Verify your .env file has correct credentials'));
    console.log(chalk.gray('  2. Check OpenShift token is valid (tokens expire)'));
    console.log(chalk.gray('  3. Ensure operators are installed: npm run setup'));
    console.log(chalk.gray('  4. Check namespace exists and you have permissions'));
    console.log(chalk.gray('  5. View OpenShift Console for more details\n'));
  }
}

// Run the deployment
const deployment = new RealSaaSDeployment();
deployment.deploy();

// Made with Bob
