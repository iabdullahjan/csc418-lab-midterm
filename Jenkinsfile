// True when the Docker Hub credential exists in Jenkins. Without it the push stage is skipped.
def hasDockerHubCredential() {
    try {
        withCredentials([usernamePassword(credentialsId: 'dockerhub-credentials', usernameVariable: 'HUB_USER', passwordVariable: 'HUB_TOKEN')]) {
            return true
        }
    } catch (org.jenkinsci.plugins.credentialsbinding.impl.CredentialNotFoundException e) {
        echo 'No dockerhub-credentials in Jenkins, skipping the Docker Hub push'
        return false
    }
}

pipeline {
    agent any

    environment {
        IMAGE_NAME = "assignment-portal"
        // compose.yaml also reads IMAGE_TAG, so Compose tests and deploys this exact image
        IMAGE_TAG  = "${env.BUILD_NUMBER}"
        HUB_IMAGE  = "abdullahjan019/assignment-portal"
    }

    stages {
        stage('Check Docker') {
            steps {
                // Remove old reports so a build never publishes a previous build's results
                bat 'if exist test-results rmdir /s /q test-results'
                bat 'mkdir test-results'
                bat 'docker version'
                bat 'docker compose version'
            }
        }

        stage('Build') {
            steps {
                bat 'docker build -t %IMAGE_NAME%:%IMAGE_TAG% .'
            }
        }

        stage('Test with Docker') {
            steps {
                bat 'docker run --rm --name portal-test-docker-%BUILD_NUMBER% -v "%WORKSPACE%\\test-results:/app/test-results" -e JEST_JUNIT_OUTPUT_DIR=/app/test-results -e JEST_JUNIT_OUTPUT_NAME=junit-docker.xml %IMAGE_NAME%:%IMAGE_TAG% npm test'
            }
        }

        stage('Test with Compose') {
            steps {
                bat 'docker compose run --rm --name portal-test-compose-%BUILD_NUMBER% tests'
            }
        }

        stage('Push to Docker Hub') {
            when {
                expression { hasDockerHubCredential() }
            }
            environment {
                // Separate Docker config, so this login never touches the PC user's own login
                HUB_CONFIG = "${env.WORKSPACE}\\.docker-hub"
            }
            steps {
                withCredentials([usernamePassword(credentialsId: 'dockerhub-credentials', usernameVariable: 'HUB_USER', passwordVariable: 'HUB_TOKEN')]) {
                    bat '''
                        @echo off
                        if not exist "%HUB_CONFIG%" mkdir "%HUB_CONFIG%"
                        rem The placeholder entry stops Docker from using the Windows credential store
                        >"%HUB_CONFIG%\\config.json" echo {"auths":{"placeholder.invalid":{}}}
                        echo %HUB_TOKEN%| docker --config "%HUB_CONFIG%" login -u %HUB_USER% --password-stdin || exit /b 1
                        docker tag %IMAGE_NAME%:%IMAGE_TAG% %HUB_IMAGE%:%GIT_COMMIT% || exit /b 1
                        docker --config "%HUB_CONFIG%" push %HUB_IMAGE%:%GIT_COMMIT% || exit /b 1
                    '''
                }
            }
            post {
                always {
                    bat 'if exist "%HUB_CONFIG%" rmdir /s /q "%HUB_CONFIG%"'
                }
            }
        }

        stage('Deploy') {
            steps {
                bat 'docker compose up -d portal'
                // "latest" only ever points to an image that passed the tests
                bat 'docker tag %IMAGE_NAME%:%IMAGE_TAG% %IMAGE_NAME%:latest'
            }
        }

        stage('Health Check') {
            steps {
                powershell '''
                $healthy = $false
                for ($i = 1; $i -le 15; $i++) {
                    $status = docker inspect --format="{{.State.Health.Status}}" assignment-portal 2>$null
                    if ($status -eq "healthy") {
                        $resp = Invoke-WebRequest -Uri http://localhost:3000/health -UseBasicParsing
                        if ($resp.StatusCode -eq 200) {
                            Write-Host "Portal is healthy!"
                            $healthy = $true
                            break
                        }
                    }
                    Start-Sleep -Seconds 2
                }
                if (-not $healthy) {
                    Write-Error "Portal failed health check!"
                    exit 1
                }
                '''
            }
        }
    }

    post {
        always {
            junit allowEmptyResults: true, testResults: 'test-results/*.xml'
            // --rm already removes these; this covers aborted builds
            bat 'docker rm -f portal-test-docker-%BUILD_NUMBER% portal-test-compose-%BUILD_NUMBER% || exit 0'
        }
    }
}
