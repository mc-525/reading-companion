using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;

public class IconMaker {
    public static Icon CreateIcon() {
        int size = 64;
        var bmp = new Bitmap(size, size);
        var g = Graphics.FromImage(bmp);
        g.SmoothingMode = SmoothingMode.HighQuality;
        g.PixelOffsetMode = PixelOffsetMode.HighQuality;
        g.Clear(Color.Transparent);

        // Gradient background circle
        var rect = new Rectangle(2, 2, size-4, size-4);
        var brush = new LinearGradientBrush(rect,
            Color.FromArgb(255, 168, 85, 247),  // fuchsia-500
            Color.FromArgb(255, 245, 158, 11),  // amber-500
            LinearGradientMode.ForwardDiagonal);
        g.FillEllipse(brush, rect);
        brush.Dispose();

        // Inner glow
        var glowRect = new Rectangle(6, 6, size-12, size-12);
        var glowBrush = new LinearGradientBrush(glowRect,
            Color.FromArgb(100, 255, 255, 255),
            Color.FromArgb(0, 255, 255, 255),
            LinearGradientMode.ForwardDiagonal);
        g.FillEllipse(glowBrush, glowRect);
        glowBrush.Dispose();

        // Book shape (two pages)
        var pen = new Pen(Color.White, 2.5f);
        pen.StartCap = LineCap.Round;
        pen.EndCap = LineCap.Round;

        // Left page
        var p1 = new PointF[] {
            new PointF(20, 22),
            new PointF(20, 42),
            new PointF(31, 38),
            new PointF(31, 18),
        };
        g.DrawLines(pen, p1);

        // Right page
        var p2 = new PointF[] {
            new PointF(44, 22),
            new PointF(44, 42),
            new PointF(33, 38),
            new PointF(33, 18),
        };
        g.DrawLines(pen, p2);

        // Spine
        g.DrawLine(pen, 31, 18, 33, 18);
        g.DrawLine(pen, 31, 38, 33, 38);

        // Reading line left
        var thinPen = new Pen(Color.FromArgb(200, 255, 255, 255), 1.2f);
        thinPen.StartCap = LineCap.Round;
        thinPen.EndCap = LineCap.Round;
        g.DrawLine(thinPen, 24, 26, 27, 24);
        g.DrawLine(thinPen, 24, 30, 28, 28);
        g.DrawLine(thinPen, 24, 34, 28, 32);

        // Reading line right
        g.DrawLine(thinPen, 40, 26, 37, 24);
        g.DrawLine(thinPen, 40, 30, 36, 28);
        g.DrawLine(thinPen, 40, 34, 36, 32);

        pen.Dispose();
        thinPen.Dispose();
        g.Dispose();

        // Create icon from bitmap
        var hIcon = bmp.GetHicon();
        var icon = Icon.FromHandle(hIcon);
        return icon;
    }
}
