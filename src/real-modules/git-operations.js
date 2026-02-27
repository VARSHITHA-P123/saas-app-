import simpleGit from 'simple-git';
import chalk from 'chalk';
import fs from 'fs/promises';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

export class GitOperations {
  constructor() {
    this.repoUrl = process.env.GIT_REPO_URL;
    this.username = process.env.GIT_USERNAME;
    this.token = process.env.GIT_TOKEN;
    this.branch = process.env.GIT_BRANCH || 'main';
    this.localPath = './temp-repo';
  }

  async initialize() {
    console.log(chalk.blue('\n📦 Step 1: Git Operations'));
    console.log(chalk.gray('─'.repeat(50)));

    try {
      // Check if repo URL is configured
      if (!this.repoUrl || this.repoUrl === 'https://github.com/yourusername/saas-app.git') {
        console.log(chalk.yellow('⚠ Git repository not configured'));
        console.log(chalk.gray('  Using local git operations for demo'));
        await this.initLocalRepo();
        return { success: true, mode: 'local' };
      }

      // Clone or pull repository
      await this.cloneOrPullRepo();
      return { success: true, mode: 'remote' };

    } catch (error) {
      console.log(chalk.red(`✗ Git operation failed: ${error.message}`));
      throw error;
    }
  }

  async initLocalRepo() {
    try {
      await fs.mkdir(this.localPath, { recursive: true });
      const git = simpleGit(this.localPath);
      
      // Check if already initialized
      const isRepo = await git.checkIsRepo();
      if (!isRepo) {
        await git.init();
        console.log(chalk.green('✓ Local git repository initialized'));
      } else {
        console.log(chalk.green('✓ Using existing local repository'));
      }

      // Create sample application files
      await this.createSampleApp();
      
    } catch (error) {
      throw new Error(`Failed to initialize local repo: ${error.message}`);
    }
  }

  async createSampleApp() {
    const appPath = path.join(this.localPath, 'app');
    await fs.mkdir(appPath, { recursive: true });

    // Create a simple Node.js app
    const packageJson = {
      name: 'saas-sample-app',
      version: '1.0.0',
      main: 'server.js',
      scripts: {
        start: 'node server.js'
      },
      dependencies: {
        express: '^4.18.0'
      }
    };

    const serverJs = `
const express = require('express');
const app = express();
const PORT = process.env.PORT || 3000;

app.get('/', (req, res) => {
  res.json({ 
    message: 'SaaS Application Running',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

app.get('/health', (req, res) => {
  res.json({ status: 'healthy' });
});

app.listen(PORT, () => {
  console.log(\`Server running on port \${PORT}\`);
});
`;

    const dockerfile = `
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --production
COPY . .
EXPOSE 3000
CMD ["npm", "start"]
`;

    await fs.writeFile(path.join(appPath, 'package.json'), JSON.stringify(packageJson, null, 2));
    await fs.writeFile(path.join(appPath, 'server.js'), serverJs);
    await fs.writeFile(path.join(appPath, 'Dockerfile'), dockerfile);

    console.log(chalk.green('✓ Sample application files created'));
  }

  async cloneOrPullRepo() {
    const git = simpleGit();
    
    try {
      // Check if directory exists
      const exists = await fs.access(this.localPath).then(() => true).catch(() => false);
      
      if (exists) {
        console.log(chalk.yellow('📥 Pulling latest changes...'));
        const repoGit = simpleGit(this.localPath);
        await repoGit.pull();
        console.log(chalk.green('✓ Repository updated'));
      } else {
        console.log(chalk.yellow('📥 Cloning repository...'));
        const authUrl = this.getAuthenticatedUrl();
        await git.clone(authUrl, this.localPath);
        console.log(chalk.green('✓ Repository cloned'));
      }
    } catch (error) {
      throw new Error(`Failed to clone/pull repository: ${error.message}`);
    }
  }

  async commitAndPush(message, files = []) {
    console.log(chalk.yellow('📝 Committing changes...'));
    
    const git = simpleGit(this.localPath);
    
    try {
      // Add files
      if (files.length > 0) {
        await git.add(files);
      } else {
        await git.add('.');
      }

      // Commit
      await git.commit(message);
      console.log(chalk.green(`✓ Changes committed: ${message}`));

      // Push if remote repo is configured
      if (this.repoUrl && this.repoUrl !== 'https://github.com/yourusername/saas-app.git') {
        await git.push('origin', this.branch);
        console.log(chalk.green('✓ Changes pushed to remote'));
      }

      const log = await git.log(['-1']);
      return {
        success: true,
        commitSHA: log.latest.hash,
        message: log.latest.message,
        timestamp: log.latest.date
      };

    } catch (error) {
      throw new Error(`Failed to commit/push: ${error.message}`);
    }
  }

  async updateManifest(imageTag) {
    console.log(chalk.yellow('📝 Updating Kubernetes manifests...'));
    
    const manifestPath = path.join(this.localPath, 'k8s');
    await fs.mkdir(manifestPath, { recursive: true });

    const deployment = this.generateDeploymentManifest(imageTag);
    const service = this.generateServiceManifest();
    const route = this.generateRouteManifest();

    await fs.writeFile(path.join(manifestPath, 'deployment.yaml'), deployment);
    await fs.writeFile(path.join(manifestPath, 'service.yaml'), service);
    await fs.writeFile(path.join(manifestPath, 'route.yaml'), route);

    console.log(chalk.green('✓ Kubernetes manifests updated'));

    return await this.commitAndPush(
      `chore: update image tag to ${imageTag}`,
      ['k8s/deployment.yaml', 'k8s/service.yaml', 'k8s/route.yaml']
    );
  }

  generateDeploymentManifest(imageTag) {
    const namespace = process.env.OPENSHIFT_NAMESPACE;
    const appName = process.env.APP_NAME || 'saas-application';
    const replicas = process.env.REPLICAS || 3;
    const registryUrl = process.env.REGISTRY_URL || 'image-registry.openshift-image-registry.svc:5000';
    const imageName = process.env.APP_IMAGE_NAME || 'saas-app';

    return `apiVersion: apps/v1
kind: Deployment
metadata:
  name: ${appName}
  namespace: ${namespace}
  labels:
    app: ${appName}
spec:
  replicas: ${replicas}
  selector:
    matchLabels:
      app: ${appName}
  template:
    metadata:
      labels:
        app: ${appName}
        version: ${imageTag}
    spec:
      containers:
      - name: ${appName}
        image: ${registryUrl}/${namespace}/${imageName}:${imageTag}
        ports:
        - containerPort: 3000
          name: http
        env:
        - name: PORT
          value: "3000"
        resources:
          requests:
            memory: "128Mi"
            cpu: "100m"
          limits:
            memory: "256Mi"
            cpu: "200m"
        livenessProbe:
          httpGet:
            path: /health
            port: 3000
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /health
            port: 3000
          initialDelaySeconds: 5
          periodSeconds: 5
`;
  }

  generateServiceManifest() {
    const namespace = process.env.OPENSHIFT_NAMESPACE;
    const appName = process.env.APP_NAME || 'saas-application';

    return `apiVersion: v1
kind: Service
metadata:
  name: ${appName}
  namespace: ${namespace}
  labels:
    app: ${appName}
spec:
  selector:
    app: ${appName}
  ports:
  - name: http
    port: 80
    targetPort: 3000
    protocol: TCP
  type: ClusterIP
`;
  }

  generateRouteManifest() {
    const namespace = process.env.OPENSHIFT_NAMESPACE;
    const appName = process.env.APP_NAME || 'saas-application';
    const domain = process.env.APP_DOMAIN || `${appName}.apps.example.com`;

    return `apiVersion: route.openshift.io/v1
kind: Route
metadata:
  name: ${appName}
  namespace: ${namespace}
  labels:
    app: ${appName}
spec:
  host: ${domain}
  to:
    kind: Service
    name: ${appName}
  port:
    targetPort: http
  tls:
    termination: edge
    insecureEdgeTerminationPolicy: Redirect
`;
  }

  getAuthenticatedUrl() {
    if (!this.username || !this.token) {
      return this.repoUrl;
    }
    
    const url = new URL(this.repoUrl);
    url.username = this.username;
    url.password = this.token;
    return url.toString();
  }

  getLocalPath() {
    return this.localPath;
  }
}

export default GitOperations;

// Made with Bob
