import "./globals.css";
import Providers from "./providers";

export const metadata = {
  title: "HausLab – Inventar & Lizenz-Zentrale",
  description: "Selbst-gehostetes IT-Asset- und Lizenzmanagement",
};

export default function RootLayout({ children }) {
  return (
    <html lang="de">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
