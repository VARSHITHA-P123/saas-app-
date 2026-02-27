import { KubeConfig, CoreV1Api, AppsV1Api, CustomObjectsApi, NetworkingV1Api } from '@kubernetes/client-node';
import dotenv from 'dotenv';

dotenv.config();

export class K8sClient {
  constructor() {
    this.kc = new KubeConfig();
    this.setupConfig();
  }

  setupConfig() {
    // Create custom kubeconfig for OpenShift
    const cluster = {
      name: 'openshift-cluster',
      server: process.env.OPENSHIFT_API_URL,
      skipTLSVerify: true // For development; use proper certs in production
    };

    const user = {
      name: 'openshift-user',
      token: process.env.OPENSHIFT_TOKEN
    };

    const context = {
      name: 'openshift-context',
      cluster: cluster.name,
      user: user.name,
      namespace: process.env.OPENSHIFT_NAMESPACE
    };

    this.kc.loadFromOptions({
      clusters: [cluster],
      users: [user],
      contexts: [context],
      currentContext: context.name
    });
  }

  getCoreV1Api() {
    return this.kc.makeApiClient(CoreV1Api);
  }

  getAppsV1Api() {
    return this.kc.makeApiClient(AppsV1Api);
  }

  getCustomObjectsApi() {
    return this.kc.makeApiClient(CustomObjectsApi);
  }

  getNetworkingV1Api() {
    return this.kc.makeApiClient(NetworkingV1Api);
  }

  getNamespace() {
    return process.env.OPENSHIFT_NAMESPACE;
  }

  async testConnection() {
    try {
      const coreApi = this.getCoreV1Api();
      await coreApi.listNamespace();
      return { success: true, message: 'Connected to OpenShift cluster' };
    } catch (error) {
      return { 
        success: false, 
        message: `Failed to connect: ${error.message}`,
        error 
      };
    }
  }
}

export default K8sClient;

// Made with Bob
