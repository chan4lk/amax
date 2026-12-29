import PizZip from "pizzip";
import { ctxFor } from "../server/context";
import { getRelease } from "../server/queries";
import { releaseNoteFile } from "../server/release-note-file";
import { createRelease, recordDeployment } from "../server/services";
import { OPEN } from "./release-db";
import { reviewDb } from "./review-db";

export const words = (xml: string) => [...xml.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map((m) => m[1]).join(" ");
export const xmlOf = (body: Uint8Array) => new PizZip(body).file("word/document.xml")!.asText();
export const headings = (text: string) => text.match(/\b\d\. [A-Z][a-z]+(?: [a-z]+)*/g) ?? [];

export async function noteDb() {
  const d = await reviewDb();
  const ship = async (version: string, proposalKeys: string[]) => {
    await createRelease(ctxFor(d.maya), { ...OPEN, category: "prod", projectKey: "FLT", version, proposalKeys });
    for (const environment of ["UAT", "Prod"]) await recordDeployment(ctxFor(d.maya), { projectKey: "FLT", version, environment });
    return (await getRelease(d.maya, "FLT", version))!;
  };
  const docx = async (version: string, env: "prod" | "uat") => {
    const out = await releaseNoteFile(d.maya, { id: (await getRelease(d.maya, "FLT", version))!.id, env });
    if ("refused" in out) throw new Error(out.reason);
    return xmlOf(out.body);
  };
  return { ...d, ship, docx };
}
