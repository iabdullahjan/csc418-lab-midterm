# Assignment Submission Portal: Containerised CI with Jenkins and Docker

CSC418 DevOps Lab Final
Mian Abdullah Jan (FA23-BSE-019)

Repository: https://github.com/iabdullahjan/csc418-lab-midterm

A Node.js (Express) portal where students submit their name, registration number, assignment title and submission URL. Submissions are stored in one data directory on a Docker named volume. Every push to `main` starts a Jenkins pipeline that builds the image, tests it inside containers and deploys the portal.

## Project structure

```
server.js              Portal (form, validation, storage, /health)
tests/portal.test.js   Three automated tests (Jest + Supertest)
Dockerfile             Portal image
.dockerignore          Files kept out of the image
compose.yaml           portal service, tests service and named volume
Jenkinsfile            CI/CD pipeline
```

`.github/`, `ci/`, `receiver/`, `docs/` and the `start-*.bat` files are left over from the midterm (Flask version). The lab final does not use them.

## Configuration

| Variable | Default in the image | Purpose |
|---|---|---|
| `PORT` | `3000` | Port the portal listens on (address `0.0.0.0`) |
| `DATA_DIR` | `/data` | Directory that holds `submissions.json` |

## Method 1: Dockerfile

Use one method at a time, because both use port 3000 and the container name `assignment-portal`.

Build the image:

```
docker build -t assignment-portal:latest .
```

Start the portal, then open http://localhost:3000:

```
docker run -d --name assignment-portal -p 3000:3000 -v portal_data:/data assignment-portal:latest
```

Run the tests:

```
docker run --rm assignment-portal:latest npm test
```

Check persistence: save a submission, then remove the container and start a new one with the same volume. The submission is still listed.

```
docker rm -f assignment-portal
docker run -d --name assignment-portal -p 3000:3000 -v portal_data:/data assignment-portal:latest
```

## Method 2: Docker Compose

Build the image and start the portal:

```
docker compose up -d --build portal
```

Run the tests:

```
docker compose run --rm tests
```

Check persistence: save a submission, then run:

```
docker compose down
docker compose up -d portal
```

`docker compose down` removes the container and network but keeps the volume, so submissions survive. `docker compose down -v` also deletes the `portal_data` volume and every saved submission.

Inspect the volume:

```
docker volume ls
docker volume inspect portal_data
```

## Tests

| Test | Expected result |
|---|---|
| valid submission is saved and listed | Saved and shown in the list |
| missing registration number is rejected | "Registration number is required", nothing saved |
| invalid URL is rejected and not saved | "Submission URL is not valid", nothing saved |

Each test uses its own temporary directory, so the portal's real data is never touched.

## Jenkins pipeline

| Stage | What it does |
|---|---|
| Check Docker | Clears old test reports, prints `docker version` and `docker compose version` |
| Build | Builds the image, tagged with the Jenkins build number |
| Test with Docker | Runs the tests with `docker run` in a container from that image |
| Test with Compose | Runs the same tests through the Compose `tests` service |
| Push to Docker Hub | Pushes the image, tagged with the commit SHA; skipped if the credential is not set up |
| Deploy | Updates the portal with Compose, on the same `portal_data` volume |
| Health Check | Waits until the container is healthy and `/health` answers; otherwise the build fails |

If a test fails, the build fails and the push, Deploy and Health Check stages are skipped, so the running portal and its data stay unchanged. JUnit results are published and temporary test containers are removed after every run.

### Jenkins setup

1. Create a Pipeline job with **Pipeline script from SCM**, Git, this repository, branch `*/main` and script path `Jenkinsfile`.
2. Enable **GitHub hook trigger for GITScm polling**.
3. Add a **Username with password** credential with the ID `dockerhub-credentials`: the Docker Hub username, and an access token as the password.
4. Start a tunnel to Jenkins and keep it running:

   ```
   ngrok http 8080
   ```

5. In the GitHub repository, add a webhook for push events with the URL `https://<ngrok-domain>/github-webhook/` and content type `application/json`.

## Docker Hub image

https://hub.docker.com/r/abdullahjan019/assignment-portal

```
docker pull abdullahjan019/assignment-portal:<commit-sha>
```
