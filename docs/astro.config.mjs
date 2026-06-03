import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";
import lucode from "lucode-starlight";

export default defineConfig({
  integrations: [
    starlight({
      title: "Halo",
      logo: {
        src: "./src/assets/logo.svg",
        alt: "Halo logo",
        replacesTitle: true,
      },
      editLink: {
        baseUrl: "https://github.com/halojs/halo-agent/edit/main/docs",
      },
      lastUpdated: true,
      plugins: [
        lucode({
          docs: {
            includeAiUtilities: true,
          },
          navLinks: [
            { label: "Docs", link: "/guides/getting-started/" },
            { label: "Blog", link: "/guides/getting-started/" },
            { label: "Resources", link: "/reference/plugin-api/" },
          ],
        }),
      ],
      social: [{ icon: "github", label: "GitHub", href: "https://github.com/halojs/halo-agent" }],
      sidebar: [
        {
          label: "Guides",
          items: [{ label: "Example Guide", slug: "guides/example" }],
        },
        {
          label: "Reference",
          items: [{ autogenerate: { directory: "reference" } }],
        },
      ],
    }),
  ],
});
