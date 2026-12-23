# Gradle 8.13, JDK 17 and the Android 36 SDK. The preview key stays outside the project.
param(
    [string]$Gradle='gradle',
    [string]$Project=$PSScriptRoot,
    [string]$Tools=(Join-Path $env:ANDROID_HOME 'build-tools\36.0.0'),
    [string]$Out=(Join-Path $PSScriptRoot 'build')
)
$ErrorActionPreference='Stop'
function Assert-ToolSuccess([string]$Name) {
    if ($LASTEXITCODE -ne 0) { throw "$Name failed with exit code $LASTEXITCODE" }
}
New-Item -ItemType Directory -Force $Out | Out-Null
$key=Join-Path $Out 'development.jks'
$apk=Join-Path $Out 'Daylight-preview.apk'
& $Gradle -p $Project --console=plain --max-workers 3 :app:assembleRelease :app:testDebugUnitTest
Assert-ToolSuccess 'Gradle'
if (!(Test-Path -LiteralPath $key)) {
    keytool -genkeypair -keystore $key -storepass android -keypass android -alias development -keyalg RSA -keysize 2048 -validity 3650 -dname 'CN=Daylight Development'
    Assert-ToolSuccess 'development key generation'
}
$unsigned=Join-Path $Project 'app\build\outputs\apk\release\app-release-unsigned.apk'
java -jar "$Tools\lib\apksigner.jar" sign --ks $key --ks-pass pass:android --v4-signing-enabled false --out $apk $unsigned
Assert-ToolSuccess 'sign'
java -jar "$Tools\lib\apksigner.jar" verify --verbose --print-certs $apk
Assert-ToolSuccess 'verify'
& "$Tools\aapt2.exe" dump badging $apk | Select-String 'package:|sdkVersion|launchable-activity|uses-permission'
Assert-ToolSuccess 'badging'
Get-FileHash -LiteralPath $apk
