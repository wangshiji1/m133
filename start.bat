@echo off
chcp 65001 >nul
echo ======================================
echo   市政供水管网监测平台 - 启动脚本
echo ======================================

echo.
echo 检查Docker环境...
docker --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Docker 未安装，请先安装 Docker
    pause
    exit /b 1
)

docker-compose --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Docker Compose 未安装，请先安装 Docker Compose
    pause
    exit /b 1
)

echo ✅ Docker 环境检查通过

echo.
echo 启动基础设施服务...
docker-compose up -d postgres influxdb redis

echo.
echo 等待数据库初始化...
timeout /t 15 /nobreak >nul

echo.
echo 启动后端微服务...
docker-compose up -d device-service collection-service alert-service

echo.
echo 等待后端服务启动...
timeout /t 10 /nobreak >nul

echo.
echo 启动前端应用...
docker-compose up -d frontend

echo.
echo ======================================
echo   服务启动完成！
echo ======================================
echo.
echo 访问地址: http://localhost:8080
echo.
echo 服务状态:
docker-compose ps
echo.
echo 查看日志: docker-compose logs -f
echo 停止服务: docker-compose down
echo.
pause
