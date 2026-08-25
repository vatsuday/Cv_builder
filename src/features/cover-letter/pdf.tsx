import React from "react";
import { Document, Page, Text, View, StyleSheet, renderToBuffer } from "@react-pdf/renderer";

const s = StyleSheet.create({
  page: { fontFamily: "Helvetica", fontSize: 11, lineHeight: 1.5, color: "#1a1a1a", paddingTop: 56, paddingBottom: 56, paddingHorizontal: 60 },
  name: { fontFamily: "Helvetica-Bold", fontSize: 16, marginBottom: 2 },
  contact: { fontSize: 9.5, color: "#555", marginBottom: 18 },
  para: { marginBottom: 10 },
});

export function CoverLetterDocument({ name, contact, content }: { name: string; contact: string[]; content: string }) {
  const paragraphs = content.split(/\n{2,}|\r\n\r\n/).map((p) => p.trim()).filter(Boolean);
  return (
    <Document title={`Cover letter – ${name}`} author={name} producer="CareerOS">
      <Page size="A4" style={s.page} wrap>
        <View>
          <Text style={s.name}>{name}</Text>
          {contact.length > 0 && <Text style={s.contact}>{contact.join("  ·  ")}</Text>}
        </View>
        {paragraphs.map((p, i) => <Text key={i} style={s.para}>{p}</Text>)}
      </Page>
    </Document>
  );
}

export async function renderCoverLetterPdf(props: { name: string; contact: string[]; content: string }): Promise<Buffer> {
  return renderToBuffer(<CoverLetterDocument {...props} />);
}
