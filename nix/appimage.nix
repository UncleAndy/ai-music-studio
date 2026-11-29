# Running the released AppImage on NixOS.
#
# The AppImage runtime mounts its own image through FUSE and needs libfuse.so.2 — NixOS ships fuse3, so
# the runtime stops with "dlopen(): error loading libfuse.so.2". Even with FUSE the Electron binary
# inside wants /lib64/ld-linux-x86-64.so.2, which NixOS does not have either. appimageTools extracts the
# image at build time and patches the binary and its libraries into the store, so neither is needed and
# the result starts like any other program.
{ lib, appimageTools, fetchurl, version, localAppImage ? null, hash ? "" }:

let
  # In a development checkout the built AppImage is right here; otherwise the released asset is fetched
  # (then `hash` has to be filled in: nix-prefetch-url <url>).
  haveLocal = localAppImage != null && builtins.pathExists localAppImage;

  src =
    if haveLocal then
      builtins.path { path = localAppImage; name = "AI-Music-Studio-${version}.AppImage"; }
    else
      fetchurl {
        url = "https://github.com/pierrecinema/ai-music-studio/releases/download/v${version}/AIMusicStudio-${version}.AppImage";
        inherit hash;
      };
in
appimageTools.wrapType2 {
  pname = "ai-music-studio";
  inherit version src;

  # an Electron app needs a few libraries that are not inside the image
  extraPkgs = pkgs: with pkgs; [
    libpulseaudio
    libGL
    libglvnd
    alsa-lib
    libxkbcommon
    nss
    nspr
    cups
    libdrm
    mesa
  ];

  meta = {
    description = "AI Music Studio — free, open-source AI music studio with local AI song and loop generation";
    homepage = "https://github.com/pierrecinema/ai-music-studio";
    license = lib.licenses.gpl3Only;
    platforms = [ "x86_64-linux" ];
    mainProgram = "ai-music-studio";
  };
}
