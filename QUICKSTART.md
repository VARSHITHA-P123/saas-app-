# Quick Start Guide - 5 Minutes to Deploy

## Step 1: Get Your OpenShift Token (2 minutes)

1. Open your OpenShift Console:
   ```
   https://console-openshift-console.apps.zps-mcsp1.cp.fyre.ibm.com
   ```

2. Click your **username** in the top-right corner

3. Click **"Copy login command"**

4. Click **"Display Token"**

5. Copy the **token** (starts with `sha256~`)

## Step 2: Configure Environment (1 minute)

1. Copy the example file:
   ```bash
   cp .env.example .env
   ```

2. Edit `.env` and paste your token:
   ```env
   OPENSHIFT_API_URL=https://api.zps-mcsp1.cp.fyre.ibm.com:6443
   OPENSHIFT_TOKEN=sha256~YOUR_TOKEN_HERE
   OPENSHIFT_NAMESPACE=learning-workspace
   ```

3. Save the file

## Step 3: Install Operators (1 minute)

```bash
npm run setup
```

Wait for confirmation message. Operators will continue installing in background (5-10 minutes).

## Step 4: Deploy Application (1 minute to start)

```bash
npm run deploy
```

This will:
- ✅ Create a sample Node.js app
- ✅ Build container image
- ✅ Run tests and security scans
- ✅ Deploy to your OpenShift cluster

**Note:** First deployment takes 5-10 minutes as it builds the image.

## Step 5: Verify Deployment

### Option A: OpenShift Console (Easiest)

1. Go to OpenShift Console
2. Navigate to: **Workloads** → **Deployments**
3. Find: `saas-application`
4. Check status: Should show 3/3 pods ready

### Option B: Command Line

```bash
# Check if you have oc CLI installed
oc get pods

# Should show 3 pods running
```

## Access Your Application

### Create a Route (Expose to Internet)

1. In OpenShift Console:
   - Go to **Networking** → **Routes**
   - Click **Create Route**
   - Name: `saas-application`
   - Service: `saas-application`
   - Target Port: `80 → 3000`
   - ✅ Secure Route (Enable TLS)
   - Click **Create**

2. Get the URL:
   - Copy the **Location** URL
   - Open in browser
   - You should see: `{"message": "SaaS Application Running"}`

## Troubleshooting

### "Connection failed"
- Your token expired (tokens last 24 hours)
- Get a new token (Step 1) and update `.env`

### "Operators not found"
- Wait 5-10 minutes for operators to install
- Check: OpenShift Console → Operators → Installed Operators

### "Pipeline is running"
- First build takes 5-10 minutes
- Check progress: OpenShift Console → Pipelines → Pipeline Runs

### "Pods not starting"
- Check logs: OpenShift Console → Workloads → Pods → Click pod → Logs
- Common issue: Image pull - wait for pipeline to complete

## What Just Happened?

1. **Created Pipeline**: Tekton pipeline with build, test, scan stages
2. **Built Image**: Container image built with Buildah
3. **Pushed to Registry**: Image stored in OpenShift internal registry
4. **Deployed App**: 3 replicas deployed to your namespace
5. **Created Service**: Internal service for pod communication
6. **Ready for Route**: Can now expose via HTTPS route

## Next Steps

1. **View Logs**: 
   ```bash
   oc logs -f deployment/saas-application
   ```

2. **Scale Application**:
   ```bash
   oc scale deployment saas-application --replicas=5
   ```

3. **Update Application**:
   - Modify code in `temp-repo/app/server.js`
   - Run `npm run deploy` again
   - Pipeline will rebuild and redeploy

4. **Monitor**:
   - OpenShift Console → Observe → Dashboards
   - View metrics, logs, and events

## Demo Mode

Want to see a simulation first?

```bash
npm start
```

This shows what the deployment process looks like without actually deploying.

## Need Help?

- Check [SETUP.md](./SETUP.md) for detailed guide
- Check [README.md](./README.md) for full documentation
- View OpenShift Console for real-time status
- Check pipeline logs for build issues

---

**Time to first deployment: ~5 minutes + 5-10 minutes build time**

**You now have a production-ready SaaS application running on OpenShift! 🎉**