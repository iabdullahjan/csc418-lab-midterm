pipeline {
    agent any

    environment {
        IMAGE_NAME = "assignment-portal"
        IMAGE_TAG  = "${env.BUILD_NUMBER}"
    }

    stages {
        stage('Check Docker') {
            steps {
                bat 'docker version'
                bat 'docker compose version'
            }
        }

        stage('Build') {
            steps {
                bat "docker build -t ${IMAGE_NAME}:${IMAGE_TAG} -t ${IMAGE_NAME}:latest ."
            }
        }

        stage('Test with Docker') {
            steps {
                bat "docker run --rm ${IMAGE_NAME}:${IMAGE_TAG} npm test"
            }
        }

        stage('Test with Compose') {
            steps {
                bat 'if not exist test-results mkdir test-results'
                bat 'docker compose run --rm tests'
            }
        }

        stage('Deploy') {
            steps {
                bat 'docker compose up -d portal'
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
            junit allowEmptyResults: true, testResults: 'test-results/junit.xml'
            bat 'docker compose rm -f tests || exit 0'
        }
    }
}