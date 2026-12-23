# Gradle 8.13, JDK 17 and the Android 36 SDK. Keep the signing key outside the project.
# The key password is asked for while signing. For unattended builds, set DAYLIGHT_KEY_PASS.
param(
    [string]$Gradle='gradle',
    [string]$Project=$PSScriptRoot,
    [string]$Tools=(Join-Path $env:ANDROID_HOME 'build-tools\36.0.0'),
    [string]$Out=(Join-Path $PSScriptRoot 'build'),
    [string]$Key=$(if ($env:DAYLIGHT_KEY) { $env:DAYLIGHT_KEY } else { Join-Path $Out 'development.jks' }),
    [switch]$NewKey
)
$ErrorActionPreference='Stop'
function Assert-ToolSuccess([string]$Name) {
    if ($LASTEXITCODE -ne 0) { throw "$Name failed with exit code $LASTEXITCODE" }
}
# An app signed with another key cannot update an installed copy or use its Google sign-in.
$found=Test-Path -LiteralPath $Key
if ($NewKey -and $found) { throw "A signing key already exists at $Key. It was not replaced." }
if (!$NewKey -and !$found) { throw "No signing key at $Key. Pass its path with -Key, or use -NewKey to create your own." }
New-Item -ItemType Directory -Force $Out | Out-Null
$apk=Join-Path $Out 'Daylight-preview.apk'
& $Gradle -p $Project --console=plain --max-workers 3 :app:assembleRelease :app:testDebugUnitTest
Assert-ToolSuccess 'Gradle'
$create=@(); $sign=@()
if ($env:DAYLIGHT_KEY_PASS) {
    $create='-storepass:env','DAYLIGHT_KEY_PASS'
    $sign='--ks-pass','env:DAYLIGHT_KEY_PASS'
}
if ($NewKey) {
    Write-Host 'Choose a strong password for the new key and keep a private copy of both.'
    keytool -genkeypair -keystore $Key @create -alias development -keyalg RSA -keysize 2048 -validity 3650 -dname 'CN=Daylight Development'
    Assert-ToolSuccess 'signing key creation'
}
$unsigned=Join-Path $Project 'app\build\outputs\apk\release\app-release-unsigned.apk'
java -jar "$Tools\lib\apksigner.jar" sign --ks $Key @sign --v4-signing-enabled false --out $apk $unsigned
Assert-ToolSuccess 'sign'
java -jar "$Tools\lib\apksigner.jar" verify --verbose --print-certs $apk
Assert-ToolSuccess 'verify'
& "$Tools\aapt2.exe" dump badging $apk | Select-String 'package:|sdkVersion|launchable-activity|uses-permission'
Assert-ToolSuccess 'badging'
Get-FileHash -LiteralPath $apk
