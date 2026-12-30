import { Inter } from "next/font/google";
import { DigiProvider } from "@/context/DigiContext";
import LayoutServer from "@/component/layout/LayoutServer";
import { ToastContainer } from "react-toastify";
import { cookies } from "next/headers";
import { THEME_COOKIE, resolveTheme } from "@/lib/theme";
import "./styles.css";
import "./globals.scss";

const font = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--inter",
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const theme = resolveTheme(cookies().get(THEME_COOKIE)?.value);
  return (
    <DigiProvider initialTheme={theme}>
      <html lang="en" data-bs-theme={theme}>
        <body className={`${font.variable} ${theme}-theme`}>
          <LayoutServer>{children}</LayoutServer>
          <ToastContainer />
        </body>
      </html>
    </DigiProvider>
  );
}
