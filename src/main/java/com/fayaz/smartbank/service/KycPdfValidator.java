package com.fayaz.smartbank.service;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import javax.imageio.ImageIO;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.rendering.PDFRenderer;
import org.apache.pdfbox.rendering.ImageType;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

/** Only flattened pixels are retained; original PDF scripts, attachments and metadata are discarded. */
@Component
public class KycPdfValidator {
    static final int MAX_BYTES = 50_000;
    static final int MAX_PAGES = 2;

    public byte[] sanitize(MultipartFile file) {
        if (file == null || file.isEmpty() || file.getSize() >= MAX_BYTES)
            throw new IllegalArgumentException("ID document must be a PDF smaller than 50 KB (50,000 bytes).");
        List<BufferedImage> pages = new ArrayList<>();
        try {
            byte[] content = file.getBytes();
            if (content.length < 8 || !new String(content, 0, 5, StandardCharsets.US_ASCII).equals("%PDF-"))
                throw new IllegalArgumentException("Upload a valid PDF ID document, not a renamed image.");
            try (PDDocument pdf = Loader.loadPDF(content)) {
                int count = pdf.getNumberOfPages();
                if (pdf.isEncrypted() || count < 1 || count > MAX_PAGES)
                    throw new IllegalArgumentException("Use an unlocked PDF with one or two pages.");
                var renderer = new PDFRenderer(pdf);
                renderer.setSubsamplingAllowed(true);
                int width = 0, height = 0;
                for (int i = 0; i < count; i++) {
                    var box = pdf.getPage(i).getCropBox();
                    float w = box.getWidth(), h = box.getHeight();
                    if (!Float.isFinite(w) || !Float.isFinite(h) || w < 24 || h < 24 || w > 2000 || h > 2000)
                        throw new IllegalArgumentException("The PDF contains unsupported page dimensions.");
                    float scale = Math.min(2.5f, 1800f / Math.max(w,h));
                    BufferedImage page = renderer.renderImage(i, scale, ImageType.RGB);
                    pages.add(page);
                    width = Math.max(width, page.getWidth());
                    height += page.getHeight();
                }
                BufferedImage flattened = new BufferedImage(width,height,BufferedImage.TYPE_INT_RGB);
                Graphics2D g = flattened.createGraphics();
                try {
                    g.setColor(Color.WHITE); g.fillRect(0,0,width,height);
                    int y=0;
                    for (BufferedImage page : pages) {
                        g.drawImage(page,(width-page.getWidth())/2,y,null);
                        y += page.getHeight();
                    }
                } finally { g.dispose(); }
                try {
                    var out = new ByteArrayOutputStream();
                    if (!ImageIO.write(flattened,"jpeg",out) || out.size() > KycImageValidator.MAX_BYTES)
                        throw new IllegalArgumentException("The ID preview is too large. Use a simpler PDF.");
                    return out.toByteArray();
                } finally { flattened.flush(); }
            }
        } catch (IOException | IndexOutOfBoundsException e) {
            throw new IllegalArgumentException("Unable to read the PDF. Use a valid, unlocked PDF smaller than 50 KB.");
        } finally { pages.forEach(BufferedImage::flush); }
    }
}
