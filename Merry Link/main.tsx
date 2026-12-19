import { createRoot } from "react-dom/client";
import HomeClient from "@/app/HomeClient";
import GalleryClient from "@/app/gallery/GalleryClient";
import SiteSnowfall from "./SiteSnowfall";
import "./christmas.css";

const gallery = location.pathname.replace(/\/$/, "") === "/gallery";
createRoot(document.getElementById("root")!).render(
  <>{gallery ? <GalleryClient /> : <HomeClient />}<SiteSnowfall /></>,
);
