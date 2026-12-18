import { Press_Start_2P } from "next/font/google";
import { getTracks } from "@/lib/music";
import { Console } from "./console";

const pixel = Press_Start_2P({ subsets: ["latin"], weight: "400" });
export const metadata = { title: "Project Console | Max Winter-Leinweber" };

export default function ConsolePage() {
  return <Console pixelFont={pixel.style.fontFamily} tracks={getTracks()} />;
}
