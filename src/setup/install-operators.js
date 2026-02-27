import chalk from 'chalk';
import K8sClient from '../config/k8s-client.js';
import yaml from 'js-yaml';

class OperatorInstaller {
  constructor() {
    this.k8sClient = new K8sClient();
    this.customApi = this.k8sClient.getCustomObjectsApi();
    this.namespace = this.k8sClient.getNamespace();
  }

  async installAll() {
    console.log(chalk.bold.cyan('\n╔════════════════════════════════════════════════╗'));
    console.log(chalk.bold.cyan('║   OpenShift Operators Installation            ║'));
    console.log(chalk.bold.cyan('╚════════════════════════════════════════════════╝\n'));

    try {
      // Test connection first
      console.log(chalk.yellow('🔌 Testing OpenShift connection...'));
      const connectionTest = await this.k8sClient.testConnection();
      
      if (!connectionTest.success) {
        console.log(chalk.red(`✗ ${connectionTest.message}`));
        console.log(chalk.yellow('\n📝 Please ensure:'));
        console.log(chalk.gray('  1. Copy .env.example to .env'));
        console.log(chalk.gray('  2. Add your OpenShift token (from: Copy login command)'));
        console.log(chalk.gray('  3. Verify OPENSHIFT_API_URL is correct'));
        process.exit(1);
      }
      
      console.log(chalk.green(`✓ ${connectionTest.message}\n`));

      // Install operators
      await this.installTektonOperator();
      await this.installArgoCDOperator();
      await this.installCertManagerOperator();
      
      console.log(chalk.green.bold('\n✅ All operators installation initiated!'));
      console.log(chalk.yellow('\n⏳ Note: Operators may take 5-10 minutes to fully install.'));
      console.log(chalk.gray('   Check status in OpenShift Console → Operators → Installed Operators\n'));

    } catch (error) {
      console.log(chalk.red(`\n❌ Installation failed: ${error.message}`));
      console.log(chalk.gray(`\nError details: ${error.stack}`));
      process.exit(1);
    }
  }

  async installTektonOperator() {
    console.log(chalk.blue('📦 Installing OpenShift Pipelines (Tekton)...'));
    
    const subscription = {
      apiVersion: 'operators.coreos.com/v1alpha1',
      kind: 'Subscription',
      metadata: {
        name: 'openshift-pipelines-operator',
        namespace: 'openshift-operators'
      },
      spec: {
        channel: 'latest',
        name: 'openshift-pipelines-operator-rh',
        source: 'redhat-operators',
        sourceNamespace: 'openshift-marketplace',
        installPlanApproval: 'Automatic'
      }
    };

    try {
      await this.createSubscription(subscription);
      console.log(chalk.green('✓ Tekton Pipelines operator subscription created'));
    } catch (error) {
      if (error.response?.statusCode === 409) {
        console.log(chalk.yellow('⚠ Tekton Pipelines operator already exists'));
      } else {
        throw error;
      }
    }
  }

  async installArgoCDOperator() {
    console.log(chalk.blue('\n📦 Installing OpenShift GitOps (ArgoCD)...'));
    
    const subscription = {
      apiVersion: 'operators.coreos.com/v1alpha1',
      kind: 'Subscription',
      metadata: {
        name: 'openshift-gitops-operator',
        namespace: 'openshift-operators'
      },
      spec: {
        channel: 'latest',
        name: 'openshift-gitops-operator',
        source: 'redhat-operators',
        sourceNamespace: 'openshift-marketplace',
        installPlanApproval: 'Automatic'
      }
    };

    try {
      await this.createSubscription(subscription);
      console.log(chalk.green('✓ ArgoCD GitOps operator subscription created'));
    } catch (error) {
      if (error.response?.statusCode === 409) {
        console.log(chalk.yellow('⚠ ArgoCD GitOps operator already exists'));
      } else {
        throw error;
      }
    }
  }

  async installCertManagerOperator() {
    console.log(chalk.blue('\n📦 Installing Cert Manager...'));
    
    const subscription = {
      apiVersion: 'operators.coreos.com/v1alpha1',
      kind: 'Subscription',
      metadata: {
        name: 'cert-manager',
        namespace: 'openshift-operators'
      },
      spec: {
        channel: 'stable',
        name: 'cert-manager',
        source: 'community-operators',
        sourceNamespace: 'openshift-marketplace',
        installPlanApproval: 'Automatic'
      }
    };

    try {
      await this.createSubscription(subscription);
      console.log(chalk.green('✓ Cert Manager operator subscription created'));
    } catch (error) {
      if (error.response?.statusCode === 409) {
        console.log(chalk.yellow('⚠ Cert Manager operator already exists'));
      } else {
        console.log(chalk.yellow('⚠ Cert Manager may not be available in community operators'));
        console.log(chalk.gray('  You can install it manually or skip certificate management'));
      }
    }
  }

  async createSubscription(subscription) {
    return await this.customApi.createNamespacedCustomObject(
      'operators.coreos.com',
      'v1alpha1',
      subscription.metadata.namespace,
      'subscriptions',
      subscription
    );
  }
}

// Run installation
const installer = new OperatorInstaller();
installer.installAll();

// Made with Bob
