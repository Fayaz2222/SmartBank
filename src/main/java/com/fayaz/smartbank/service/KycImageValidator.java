package com.fayaz.smartbank.service;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.*;
import java.util.Locale;

/** Decode by detected image format, bound decompression, then write new bytes without original metadata. */
@Component
public class KycImageValidator {
    static final int MAX_BYTES=5*1024*1024;
    public byte[] sanitize(MultipartFile file) {
        if(file==null || file.isEmpty() || file.getSize()>MAX_BYTES)
            throw new IllegalArgumentException("Each document must be a JPEG or PNG image of at most 5 MB.");
        try (InputStream raw=file.getInputStream(); ImageInputStream input=ImageIO.createImageInputStream(raw)) {
            if(input==null) throw new IllegalArgumentException("Invalid image.");
            var readers=ImageIO.getImageReaders(input);
            if(!readers.hasNext()) throw new IllegalArgumentException("Only JPEG and PNG images are accepted.");
            ImageReader reader=readers.next();
            try {
                String format=reader.getFormatName().toLowerCase(Locale.ROOT);
                if(!format.equals("jpeg")&&!format.equals("png")) throw new IllegalArgumentException("Only JPEG and PNG images are accepted.");
                reader.setInput(input,true,true);
                int width=reader.getWidth(0), height=reader.getHeight(0);
                if(width<64 || height<64 || width>6000 || height>6000 || (long)width*height>16_000_000)
                    throw new IllegalArgumentException("Image dimensions must be at least 64px and no more than 16 megapixels.");
                BufferedImage decoded=reader.read(0);
                BufferedImage clean=new BufferedImage(width,height,BufferedImage.TYPE_INT_RGB);
                Graphics2D graphics=clean.createGraphics();
                try {graphics.setColor(Color.WHITE); graphics.fillRect(0,0,width,height); graphics.drawImage(decoded,0,0,null);}
                finally {graphics.dispose();decoded.flush();}
                ByteArrayOutputStream output=new ByteArrayOutputStream();
                try {if(!ImageIO.write(clean,"jpeg",output) || output.size()>MAX_BYTES) throw new IllegalArgumentException("Image is too large after processing. Use a smaller image.");}
                finally {clean.flush();}
                return output.toByteArray();
            } finally {reader.dispose();}
        } catch(IOException | IndexOutOfBoundsException ex) {throw new IllegalArgumentException("Unable to read image. Upload a valid JPEG or PNG.");}
    }
}
