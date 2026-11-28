; Compiled by build-bundle.ps1 using Inno Setup 6.3 or newer.
#ifndef BundleVersion
  #define BundleVersion "0.1.0-beta"
#endif
#ifndef StageDir
  #error StageDir must point to the prepared VST3 directory
#endif
#ifndef OutputDir
  #error OutputDir must point to the installer output directory
#endif

[Setup]
AppId={{955A17BE-0DF8-48E8-AEAC-A755B70480FC}
AppName=ioline suite
AppVersion={#BundleVersion}
AppPublisher=ioline
AppPublisherURL=https://github.com/invot
DefaultDirName={autopf}\ioline bundle
DisableDirPage=yes
DisableProgramGroupPage=yes
PrivilegesRequired=admin
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
OutputDir={#OutputDir}
OutputBaseFilename=ioline-bundle-{#BundleVersion}-Windows
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
SetupLogging=yes
VersionInfoDescription=ioline suite - eight beta VST3 plugins
InfoBeforeFile=bundle-notice.txt
UninstallDisplayName=ioline suite (VST3 plugins)

[Files]
Source: "{#StageDir}\*"; DestDir: "{commoncf64}\VST3\ioline"; Flags: ignoreversion recursesubdirs createallsubdirs

[Messages]
WelcomeLabel2=This installs the ioline suite of eight free VST3 plugins for Windows.%n%nAll plugins are in beta and still in the testing phase. Close your audio applications before continuing. After installation, rescan plugins in your DAW.
