@echo off
rem nostro: mine, run a node, use the wallet and watch the live screen on the Nostro testnet (Windows).
rem   nostro mine <address>     mine to an address (with no address: mine to your wallet, or make one first)
rem   nostro node [--public]    run a full node that helps the network, without mining
rem   nostro wallet new         make a wallet (nostro wallet help lists the other wallet commands)
rem   nostro tx <id>            look up one payment and check both of its signatures
rem   nostro watch              the live screen of a node that's already running
rem   nostro version
rem Your chain is kept in %USERPROFILE%\nostro\data and your wallet in %USERPROFILE%\nostro\wallet.json.
rem If the node stops because of an error, it starts again by itself after 10 seconds.
setlocal
if "%NOSTRO_HOME%"=="" if exist "%~dp0..\app\chain\start.js" set "NOSTRO_HOME=%~dp0.."
if "%NOSTRO_HOME%"=="" set "NOSTRO_HOME=%USERPROFILE%\nostro"
set "APP=%~dp0chain"
if not exist "%APP%\start.js" set "APP=%NOSTRO_HOME%\app\chain"
if "%NOSTRO_DATA%"=="" set "NOSTRO_DATA=%NOSTRO_HOME%\data"
if "%NOSTRO_WALLET%"=="" set "NOSTRO_WALLET=%NOSTRO_HOME%\wallet.json"
set "NOSTRO_LAUNCHER=1"

where node >nul 2>nul
if errorlevel 1 (
  echo Nostro needs Node.js 22 or later, and it isn't installed. Get the LTS version from https://nodejs.org
  exit /b 1
)
if not exist "%APP%\start.js" (
  echo Nostro isn't installed in %NOSTRO_HOME%. Install it with: irm https://nostro-5x7.pages.dev/install.ps1 ^| iex
  exit /b 1
)
if not exist "%NOSTRO_DATA%" mkdir "%NOSTRO_DATA%"

set "COMMAND=%~1"
if "%COMMAND%"=="" goto help
rem Everything after the command word, in ARGS.
set "ARGS="
shift
:collect
if "%~1"=="" goto dispatch
set ARGS=%ARGS% %1
shift
goto collect

:dispatch
if /i "%COMMAND%"=="mine" goto mine
if /i "%COMMAND%"=="node" goto node
if /i "%COMMAND%"=="wallet" goto wallet
if /i "%COMMAND%"=="tx" goto tx
if /i "%COMMAND%"=="watch" goto watch
if /i "%COMMAND%"=="version" goto version
if /i "%COMMAND%"=="--version" goto version
if /i "%COMMAND%"=="-v" goto version
if /i "%COMMAND%"=="help" goto help
if /i "%COMMAND%"=="--help" goto help
if /i "%COMMAND%"=="-h" goto help
echo nostro doesn't know "%COMMAND%". Run nostro help to see the commands. 1>&2
exit /b 1

:mine
rem An address can go anywhere after mine; with none, it offers your wallet, or to make one.
set "NOSTRO_COMMAND=mine"
goto run

:node
set "NOSTRO_COMMAND=node"
set "NOSTRO_NO_OFFER=1"
goto run

:run
node "%APP%\start.js"%ARGS%
set "CODE=%errorlevel%"
if "%CODE%"=="0" exit /b 0
rem 2 means it crashed while running; anything else means it couldn't start, and the message above says why.
if not "%CODE%"=="2" exit /b %CODE%
echo The node stopped. It starts again in 10 seconds (Ctrl+C to quit).
timeout /t 10 /nobreak >nul
goto run

:wallet
node "%APP%\wallet.js"%ARGS%
exit /b %errorlevel%

:tx
node "%APP%\wallet.js" tx%ARGS%
exit /b %errorlevel%

:watch
node "%APP%\watch.js"%ARGS%
exit /b %errorlevel%

:version
for /f "delims=" %%v in ('node -p "require(process.argv[1]).version" "%APP%\package.json"') do echo nostro %%v
exit /b 0

:help
node "%APP%\start.js" --help
exit /b 0
