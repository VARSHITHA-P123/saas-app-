#!/bin/bash

echo "🚀 Simple SaaS Application Deployment"
echo "======================================"
echo ""

# Set variables
NAMESPACE="learning-workspace"
APP_NAME="saas-application"

echo "📦 Creating deployment..."

# Create deployment
cat <<EOF | oc apply -f -
apiVersion: apps/v1
kind: Deployment
metadata:
  name: ${APP_NAME}
  namespace: ${NAMESPACE}
  labels:
    app: ${APP_NAME}
spec:
  replicas: 3
  selector:
    matchLabels:
      app: ${APP_NAME}
  template:
    metadata:
      labels:
        app: ${APP_NAME}
    spec:
      containers:
      - name: ${APP_NAME}
        image: registry.access.redhat.com/ubi8/nodejs-20-minimal:latest
        command: ["/bin/sh"]
        args:
          - -c
          - |
            cat > /tmp/server.js << 'ENDOFFILE'
            const http = require('http');
            const server = http.createServer((req, res) => {
              if (req.url === '/health') {
                res.writeHead(200, {'Content-Type': 'application/json'});
                res.end(JSON.stringify({status: 'healthy'}));
              } else {
                res.writeHead(200, {'Content-Type': 'application/json'});
                res.end(JSON.stringify({
                  message: 'SaaS Application Running!',
                  version: '1.0.0',
                  timestamp: new Date().toISOString(),
                  pod: process.env.HOSTNAME
                }));
              }
            });
            server.listen(3000, () => console.log('Server running on port 3000'));
            ENDOFFILE
            node /tmp/server.js
        ports:
        - containerPort: 3000
          name: http
        resources:
          requests:
            memory: "64Mi"
            cpu: "50m"
          limits:
            memory: "128Mi"
            cpu: "100m"
        livenessProbe:
          httpGet:
            path: /health
            port: 3000
          initialDelaySeconds: 10
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /health
            port: 3000
          initialDelaySeconds: 5
          periodSeconds: 5
EOF

echo "✓ Deployment created"
echo ""

echo "🌐 Creating service..."

# Create service
cat <<EOF | oc apply -f -
apiVersion: v1
kind: Service
metadata:
  name: ${APP_NAME}
  namespace: ${NAMESPACE}
  labels:
    app: ${APP_NAME}
spec:
  selector:
    app: ${APP_NAME}
  ports:
  - name: http
    port: 80
    targetPort: 3000
    protocol: TCP
  type: ClusterIP
EOF

echo "✓ Service created"
echo ""

echo "🔗 Creating route..."

# Create route
cat <<EOF | oc apply -f -
apiVersion: route.openshift.io/v1
kind: Route
metadata:
  name: ${APP_NAME}
  namespace: ${NAMESPACE}
  labels:
    app: ${APP_NAME}
spec:
  to:
    kind: Service
    name: ${APP_NAME}
  port:
    targetPort: http
  tls:
    termination: edge
    insecureEdgeTerminationPolicy: Redirect
EOF

echo "✓ Route created"
echo ""

echo "⏳ Waiting for pods to be ready..."
oc wait --for=condition=ready pod -l app=${APP_NAME} -n ${NAMESPACE} --timeout=300s

echo ""
echo "🎉 DEPLOYMENT SUCCESSFUL!"
echo ""
echo "📊 Deployment Info:"
oc get deployment ${APP_NAME} -n ${NAMESPACE}
echo ""
echo "🔗 Access URL:"
oc get route ${APP_NAME} -n ${NAMESPACE} -o jsonpath='{.spec.host}'
echo ""
echo ""
echo "📝 Useful Commands:"
echo "  • View pods: oc get pods -n ${NAMESPACE}"
echo "  • View logs: oc logs -f deployment/${APP_NAME} -n ${NAMESPACE}"
echo "  • Test app: curl https://\$(oc get route ${APP_NAME} -n ${NAMESPACE} -o jsonpath='{.spec.host}')"
echo ""

# Made with Bob
