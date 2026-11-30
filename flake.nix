{
  description = "AI Music Studio: run the released AppImage on NixOS (no libfuse.so.2, no /lib64), and a shell for building it from source";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-26.05";

  outputs = { self, nixpkgs }:
    let
      systems = [ "x86_64-linux" ];
      forEachSystem = f: nixpkgs.lib.genAttrs systems (system: f (import nixpkgs { inherit system; }));
    in
    {
      packages = forEachSystem (pkgs: {
        # nix build .#   ->  ./result/bin/ai-music-studio   (no FUSE, no /lib64 — see nix/appimage.nix)
        ai-music-studio = pkgs.callPackage ./nix/appimage.nix {
          version = "1.1.0";
          # A locally built AppImage cannot be named here: the source of a flake is what Git tracks, and
          # dist/ is ignored. Without it the released asset of `version` is fetched (then fill in `hash`
          # in nix/appimage.nix: nix-prefetch-url <url>). For a local build use:
          #   nix build --impure --expr '((builtins.getFlake (toString ./.))
          #     .packages.x86_64-linux.ai-music-studio).override { localAppImage = /abs/path/AIMusicStudio-1.1.0.AppImage; }'
          localAppImage = null;
        };
        default = self.packages.${pkgs.stdenv.hostPlatform.system}.ai-music-studio;
      });

      devShells = forEachSystem (pkgs: {
        # nix develop — everything the project needs (see CLAUDE.md, "Checks")
        default = pkgs.mkShell {
          packages = with pkgs; [
            nodejs_22 pnpm python311 cmake ninja pkg-config gcc
            freetype fontconfig libx11 libxrandr libxinerama libxcursor libxcomposite
            alsa-lib libGL xorgproto gtk3
            zlib stdenv.cc.cc.lib
          ];
          shellHook = ''
            echo "AI Music Studio — dev shell"
            echo "  build and test:  pnpm install && (cd apps/desktop && pnpm typecheck && pnpm test)"
            echo "  the backend:     (cd apps/server && python -m pytest tests/ -q)"
            echo "  AppImage:        (cd apps/desktop && node ../../node_modules/electron-vite/bin/electron-vite.js build)"
            echo "                   node node_modules/electron-builder/cli.js --linux AppImage --publish never --projectDir apps/desktop"
            echo "  run it here:     nix build .# && ./result/bin/ai-music-studio"
            # the AI engines' pip wheels need these on the loader path on NixOS
            export LD_LIBRARY_PATH="${pkgs.zlib}/lib:${pkgs.stdenv.cc.cc.lib}/lib:${pkgs.libGL}/lib:${pkgs.alsa-lib}/lib:${pkgs.libx11}/lib''${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
          '';
        };
      });
    };
}
