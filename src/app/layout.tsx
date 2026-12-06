import "./globals.css";
import { SceneAssetGate } from "@/components/games/scene-asset-gate";
import { sceneLoadingCSS } from "@/components/games/scene-loading-css";
import { SCENE_ASSETS } from "@/lib/scene-assets";
export const metadata = { title: "FTC Deep Dive | BIOBUZZ", robots: { index: false, follow: false } };
export default function Layout({children}: {children: React.ReactNode}) {
  return <html lang="ro"><head>
    <style dangerouslySetInnerHTML={{ __html: sceneLoadingCSS }} />
    {SCENE_ASSETS.map(asset => <link key={asset.url} rel="preload" href={asset.url} as={asset.kind === "font" ? "font" : "image"} type={asset.kind === "font" ? "font/ttf" : "image/webp"} crossOrigin={asset.kind === "font" ? "anonymous" : undefined} />)}
  </head><body><SceneAssetGate>{children}</SceneAssetGate></body></html>;
}
