import { promises as fs } from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { databaseConnected } from "./db.js";
import { SiteContent } from "./models.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const DATA_FILE = path.resolve(here, "../data/content.json");

async function readFileContent() {
  return JSON.parse(await fs.readFile(DATA_FILE, "utf8"));
}

function injectRuntimeSettings(content) {
  return {
    ...content,
    settings: {
      ...content.settings,
      whatsappNumber:
        process.env.WHATSAPP_NUMBER || content.settings?.whatsappNumber || "",
    },
  };
}

export async function getContent() {
  const staticContent = await readFileContent();

  if (!databaseConnected()) {
    return injectRuntimeSettings(staticContent);
  }

  let doc = await SiteContent.findById("primary").lean();

  if (!doc) {
    doc = await SiteContent.create({
      _id: "primary",
      ...staticContent,
    });

    doc = doc.toObject();
  }

  return injectRuntimeSettings({
    ...staticContent,
    posts: doc.posts ?? staticContent.posts,
  });
}

export async function saveContent(content) {
  if (!databaseConnected()) {
    throw new Error("Saving blog posts requires MongoDB.");
  }

  await SiteContent.findByIdAndUpdate(
    "primary",
    {
      $set: {
        posts: content.posts,
        updatedAt: new Date(),
      },
    },
    {
      new: true,
    },
  );

  return getContent();
}
