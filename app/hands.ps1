# CUBE's hands: opens, closes and switches windows, and plays songs in Spotify.
# Reads one JSON command per line and answers with one JSON line. It has no command that runs free text or touches files.
param([switch]$Load)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$code = @'
using System; using System.Text; using System.Collections.Generic; using System.Runtime.InteropServices;
public class CubeWin {
  delegate bool Each(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(Each e, IntPtr l);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] static extern int SetWindowLong(IntPtr h, int i, int v);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool BringWindowToTop(IntPtr h);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern bool AttachThreadInput(uint a, uint b, bool on);
  [DllImport("user32.dll")] static extern void keybd_event(byte k, byte s, uint f, UIntPtr x);
  [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
  [DllImport("user32.dll")] public static extern bool LockWorkStation();
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int s);
  public static string Title(long h) { StringBuilder s = new StringBuilder(400); GetWindowText(new IntPtr(h), s, 400); return s.ToString(); }
  public static uint Pid(long h) { uint p; GetWindowThreadProcessId(new IntPtr(h), out p); return p; }
  public static bool Alive(long h) { return IsWindow(new IntPtr(h)) && IsWindowVisible(new IntPtr(h)); }
  public static long Front() { return GetForegroundWindow().ToInt64(); }
  public static long[] All() {
    List<long> r = new List<long>();
    EnumWindows(delegate(IntPtr h, IntPtr l) {
      if (!IsWindowVisible(h) || (GetWindowLong(h, -20) & 0x80) != 0) return true;
      int c = 0; try { DwmGetWindowAttribute(h, 14, out c, 4); } catch { }
      if (c == 0 && Title(h.ToInt64()) != "") r.Add(h.ToInt64());
      return true;
    }, IntPtr.Zero);
    return r.ToArray();
  }
  [StructLayout(LayoutKind.Sequential)] public struct Box { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential)] struct Mon { public int Size; public Box All, Work; public uint Flags; }
  [StructLayout(LayoutKind.Sequential)] struct Msg { public IntPtr H; public uint M; public IntPtr W, P; public uint T; public int X, Y; public uint Q; }
  [StructLayout(LayoutKind.Sequential)] public struct Spot { public int X, Y; }
  [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] static extern bool GetCursorPos(out Spot p);
  [DllImport("user32.dll")] static extern void mouse_event(uint f, uint x, uint y, int d, UIntPtr e);
  public static int[] Cursor() { Spot p; GetCursorPos(out p); return new int[] { p.X, p.Y }; }
  // Glides instead of jumping, so you can follow it with your eyes
  public static void Glide(int x, int y) { Spot p; GetCursorPos(out p); for (int i = 1; i <= 12; i++) { double t = i / 12.0; t = t * t * (3 - 2 * t); SetCursorPos((int)Math.Round(p.X + (x - p.X) * t), (int)Math.Round(p.Y + (y - p.Y) * t)); System.Threading.Thread.Sleep(12); } }
  public static void Mouse(string what) {
    uint down = what == "right" ? 8u : 2u, up = what == "right" ? 16u : 4u;
    if (what != "release") mouse_event(down, 0, 0, 0, UIntPtr.Zero); if (what == "hold") return;
    System.Threading.Thread.Sleep(30); mouse_event(up, 0, 0, 0, UIntPtr.Zero);
    if (what == "double") { System.Threading.Thread.Sleep(70); mouse_event(2, 0, 0, 0, UIntPtr.Zero); System.Threading.Thread.Sleep(30); mouse_event(4, 0, 0, 0, UIntPtr.Zero); }
  }
  public static void Wheel(int d) { mouse_event(0x800, 0, 0, d, UIntPtr.Zero); }
  public static int[] Area(long w) { IntPtr h = new IntPtr(w); Box b = new Box(); try { if (DwmGetWindowBox(h, 9, out b, 16) != 0) GetWindowRect(h, out b); } catch { GetWindowRect(h, out b); } Mon m = new Mon(); m.Size = Marshal.SizeOf(typeof(Mon)); GetMonitorInfo(MonitorFromWindow(h, 2), ref m); return new int[] { Math.Max(b.L, m.All.L), Math.Max(b.T, m.All.T), Math.Min(b.R, m.All.R), Math.Min(b.B, m.All.B) }; }
  [DllImport("dwmapi.dll", EntryPoint = "DwmGetWindowAttribute")] static extern int DwmGetWindowBox(IntPtr h, int a, out Box v, int s);
  public static double Scale(long w) { try { return GetDpiForWindow(new IntPtr(w)) / 96.0; } catch { return 1; } }
  [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr v);
  [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] static extern uint GetDpiForWindow(IntPtr h);
  [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr h, uint f);
  [DllImport("user32.dll", CharSet = CharSet.Auto)] static extern bool GetMonitorInfo(IntPtr m, ref Mon i);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out Box b);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int t, uint f);
  [DllImport("user32.dll")] static extern int SetWindowRgn(IntPtr h, IntPtr r, bool draw);
  [DllImport("gdi32.dll")] static extern IntPtr CreateRoundRectRgn(int l, int t, int r, int b, int w, int h);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindowEx(IntPtr p, IntPtr after, string cls, string name);
  [DllImport("user32.dll")] static extern bool RegisterHotKey(IntPtr h, int id, uint mod, uint key);
  [DllImport("user32.dll")] static extern int GetMessage(out Msg m, IntPtr h, uint a, uint b);
  public static void RealPixels() { try { if (SetProcessDpiAwarenessContext(new IntPtr(-4))) return; } catch { } try { SetProcessDPIAware(); } catch { } }
  // Shrinks CUBE's own window to a small one in the corner that stays on top, showing only the page and not the title bar
  public static string Corner(long w, int width, int height, bool left) {
    IntPtr h = new IntPtr(w); double k = 1; try { k = GetDpiForWindow(h) / 96.0; } catch { }
    ShowWindow(h, 9); SetWindowRgn(h, IntPtr.Zero, false);
    Mon m = new Mon(); m.Size = Marshal.SizeOf(typeof(Mon)); GetMonitorInfo(MonitorFromWindow(h, 2), ref m);
    int cw = (int)(width * k), ch = (int)(height * k), gap = (int)(14 * k);
    Box b = new Box(), p = new Box(); bool page = false;
    SetWindowPos(h, new IntPtr(-1), m.Work.R - cw - gap, m.Work.B - ch - gap, cw, ch, 0x10);
    for (int turn = 0; turn < 2; turn++) {
      System.Threading.Thread.Sleep(260);
      IntPtr child = FindWindowEx(h, IntPtr.Zero, "Chrome_RenderWidgetHostHWND", null);
      GetWindowRect(h, out b); page = child != IntPtr.Zero && GetWindowRect(child, out p) && p.R > p.L && p.B > p.T && p.T >= b.T;
      if (!page) p = b;
      if (turn == 0) { // grow by the size of the frame, so the page itself gets the size asked for, then line it up with the corner
        int fw = (b.R - b.L) - (p.R - p.L), fh = (b.B - b.T) - (p.B - p.T), ox = p.L - b.L, oy = p.T - b.T, pw = Math.Max(cw, p.R - p.L);
        SetWindowPos(h, new IntPtr(-1), (left ? m.Work.L + gap : m.Work.R - pw - gap) - ox, m.Work.B - ch - gap - oy, pw + fw, ch + fh, 0x10);
      }
    }
    if (page) SetWindowRgn(h, CreateRoundRectRgn(p.L - b.L, p.T - b.T, p.R - b.L + 1, p.B - b.T + 1, (int)(16 * k), (int)(16 * k)), true);
    return (p.R - p.L) + "x" + (p.B - p.T) + " at " + p.L + "," + p.T + (page ? "" : " with frame") + " scale " + k;
  }
  // The page's window goes out of sight while he floats. It keeps running there.
  // Above everything for a moment, without taking the keyboard
  public static bool Above(long w, bool on) { return SetWindowPos(new IntPtr(w), new IntPtr(on ? -1 : -2), 0, 0, 0, 0, 0x13); }
  public static void Aside(long w) { IntPtr h = new IntPtr(w); SetWindowLong(h, -20, GetWindowLong(h, -20) | 0x8000000); ShowWindow(h, 4); SetWindowPos(h, new IntPtr(1), -31000, 100, 640, 480, 0x10); }
  public static bool Full(long w) { IntPtr h = new IntPtr(w); SetWindowLong(h, -20, GetWindowLong(h, -20) & ~0x8000000); SetWindowRgn(h, IntPtr.Zero, true); Box b; GetWindowRect(h, out b); if (b.L < -20000) SetWindowPos(h, IntPtr.Zero, 80, 60, 1100, 700, 0x14); SetWindowPos(h, new IntPtr(-2), 0, 0, 0, 0, 0x13); ShowWindow(h, 3); return Activate(w); }
  // Ctrl+Alt+C, from any app: pause the music and listen
  public static void Hotkey() {
    System.Threading.Thread t = new System.Threading.Thread(delegate() {
      if (!RegisterHotKey(IntPtr.Zero, 1, 0x4003, 0x43)) { Console.Out.WriteLine("{\"event\":\"nokey\"}"); return; }
      Msg m; while (GetMessage(out m, IntPtr.Zero, 0, 0) > 0) if (m.M == 0x312) { Console.Out.WriteLine("{\"event\":\"talk\"}"); Console.Out.Flush(); }
    });
    t.IsBackground = true; t.Start();
  }
  public static void Close(long h) { PostMessage(new IntPtr(h), 0x10, IntPtr.Zero, IntPtr.Zero); }
  public static void Show(long h, int how) { ShowWindow(new IntPtr(h), how); }
  public static bool Activate(long w) {
    IntPtr h = new IntPtr(w), f = GetForegroundWindow(); uint p;
    if (IsIconic(h)) ShowWindow(h, 9);
    if (f == h) return true;
    uint me = GetCurrentThreadId(), other = GetWindowThreadProcessId(f, out p);
    bool on = other != 0 && other != me && AttachThreadInput(me, other, true);
    BringWindowToTop(h); SetForegroundWindow(h);
    if (on) AttachThreadInput(me, other, false);
    for (int i = 0; i < 10 && GetForegroundWindow() != h; i++) System.Threading.Thread.Sleep(30);
    return GetForegroundWindow() == h;
  }
  public static void Keys(byte[] k) {
    foreach (byte b in k) keybd_event(b, 0, Ext(b), UIntPtr.Zero);
    for (int i = k.Length - 1; i >= 0; i--) keybd_event(k[i], 0, 2 | Ext(k[i]), UIntPtr.Zero);
  }
  static uint Ext(byte b) { return (b >= 0xAD && b <= 0xB3) || (b >= 0x21 && b <= 0x28) || b == 0x5B || b == 0x2C ? 1u : 0u; }
}
'@

# Number labels drawn over the screen, so anything can be clicked by its number. Clicks pass straight through them.
$marks = @'
using System; using System.Drawing; using System.Drawing.Imaging; using System.IO; using System.Net.Sockets; using System.Text; using System.Threading; using System.Windows.Forms; using System.Runtime.InteropServices;
// A see-through window. What it shows is one picture with real transparency, and clicks go through the empty parts.
public class CubeSheet : Form {
  [StructLayout(LayoutKind.Sequential)] struct P { public int X, Y; public P(int x, int y) { X = x; Y = y; } }
  [StructLayout(LayoutKind.Sequential, Pack = 1)] struct Blend { public byte Op, Flags, Alpha, Format; }
  [DllImport("user32.dll", SetLastError = true)] static extern bool UpdateLayeredWindow(IntPtr h, IntPtr dst, ref P at, ref P size, IntPtr src, ref P from, int key, ref Blend b, int flags);
  [DllImport("user32.dll")] static extern IntPtr GetDC(IntPtr h);
  [DllImport("user32.dll")] static extern int ReleaseDC(IntPtr h, IntPtr dc);
  [DllImport("gdi32.dll")] static extern IntPtr CreateCompatibleDC(IntPtr dc);
  [DllImport("gdi32.dll")] static extern bool DeleteDC(IntPtr dc);
  [DllImport("gdi32.dll")] static extern IntPtr SelectObject(IntPtr dc, IntPtr o);
  [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr o);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int t, uint f);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  readonly int extra;
  protected CubeSheet(int style) { extra = style; FormBorderStyle = FormBorderStyle.None; ShowInTaskbar = false; StartPosition = FormStartPosition.Manual; AutoScaleMode = AutoScaleMode.None; }
  protected override bool ShowWithoutActivation { get { return true; } }
  // layered, tool window, never takes the focus, always on top
  protected override CreateParams CreateParams { get { CreateParams c = base.CreateParams; c.ExStyle |= 0x80000 | 0x80 | 0x8000000 | 0x8 | extra; return c; } }
  protected bool Picture(Bitmap b, int x, int y) {
    IntPtr screen = GetDC(IntPtr.Zero), dc = CreateCompatibleDC(screen), pic = IntPtr.Zero, old = IntPtr.Zero;
    try {
      pic = b.GetHbitmap(Color.FromArgb(0)); old = SelectObject(dc, pic);
      P at = new P(x, y), size = new P(b.Width, b.Height), from = new P(0, 0); Blend k = new Blend(); k.Alpha = 255; k.Format = 1;
      return UpdateLayeredWindow(Handle, screen, ref at, ref size, dc, ref from, 0, ref k, 2);
    } finally { if (old != IntPtr.Zero) SelectObject(dc, old); if (pic != IntPtr.Zero) DeleteObject(pic); DeleteDC(dc); ReleaseDC(IntPtr.Zero, screen); }
  }
  protected bool Up() { ShowWindow(Handle, 8); SetWindowPos(Handle, new IntPtr(-1), 0, 0, 0, 0, 0x13 | 0x40); return IsWindowVisible(Handle); }
  protected void Down() { ShowWindow(Handle, 0); }
  protected static T Start<T>(Func<T> make) where T : Form {
    T made = null; ManualResetEvent up = new ManualResetEvent(false);
    Thread th = new Thread(delegate() { made = make(); IntPtr h = made.Handle; up.Set(); Application.Run(); });
    th.SetApartmentState(ApartmentState.STA); th.IsBackground = true; th.Start(); up.WaitOne(5000); return made;
  }
}
// Number labels over the screen, so anything can be clicked by its number
public class CubeMarks : CubeSheet {
  static CubeMarks one; static bool on;
  CubeMarks() : base(0x20) { }
  bool Draw(int[] xs, int[] ys, string[] ts, float k) {
    Rectangle all = SystemInformation.VirtualScreen;
    using (Bitmap b = new Bitmap(all.Width, all.Height, PixelFormat.Format32bppPArgb)) {
      using (Graphics g = Graphics.FromImage(b)) using (Font font = new Font("Segoe UI", 12.5f * k, FontStyle.Bold, GraphicsUnit.Pixel)) using (Brush back = new SolidBrush(Color.FromArgb(255, 27, 36, 44))) using (Pen edge = new Pen(Color.FromArgb(255, 79, 210, 255), k)) using (StringFormat mid = new StringFormat()) {
        g.TextRenderingHint = System.Drawing.Text.TextRenderingHint.AntiAliasGridFit; mid.Alignment = StringAlignment.Center; mid.LineAlignment = StringAlignment.Center;
        for (int i = 0; i < xs.Length; i++) {
          SizeF s = g.MeasureString(ts[i], font);
          Rectangle r = new Rectangle(Math.Max(0, Math.Min(all.Width - (int)s.Width - 4, xs[i] - all.Left)), Math.Max(0, ys[i] - all.Top), (int)(s.Width + 2 * k), (int)(s.Height + k));
          g.FillRectangle(back, r); g.DrawRectangle(edge, r); g.DrawString(ts[i], font, Brushes.White, r, mid);
        }
      }
      return Picture(b, all.Left, all.Top);
    }
  }
  public static bool Put(int[] x, int[] y, string[] t, float scale) {
    if (one == null) one = Start<CubeMarks>(delegate { return new CubeMarks(); });
    bool ok = false; one.Invoke(new MethodInvoker(delegate { ok = one.Draw(x, y, t, scale) && one.Up(); })); on = ok; return ok;
  }
  public static void Drop() { if (one != null && on) { on = false; one.Invoke(new MethodInvoker(delegate { one.Down(); })); } }
}
// CUBE himself, floating on the desktop with nothing around him. The page draws him and sends the pictures here.
public class CubeFloat : CubeSheet {
  static CubeFloat one; static Point spot = new Point(int.MinValue, 0);
  volatile bool on; int side = 260; bool shown, drag, moved; Point from, at; System.Windows.Forms.Timer once; volatile string trouble = ""; readonly ManualResetEvent first = new ManualResetEvent(false);
  CubeFloat() : base(0) { Cursor = Cursors.Hand; once = new System.Windows.Forms.Timer(); once.Interval = 280; once.Tick += delegate { once.Stop(); Tell("talk"); }; }
  static void Tell(string what) { Console.Out.WriteLine("{\"event\":\"" + what + "\"}"); Console.Out.Flush(); }
  protected override void OnMouseDown(MouseEventArgs e) { if (e.Button == MouseButtons.Left) { drag = true; moved = false; from = MousePosition; at = spot; } }
  protected override void OnMouseMove(MouseEventArgs e) { if (!drag) return; Point p = MousePosition; if (!moved && Math.Abs(p.X - from.X) + Math.Abs(p.Y - from.Y) < 6) return; moved = true; spot = new Point(at.X + p.X - from.X, at.Y + p.Y - from.Y); SetDesktopLocation(spot.X, spot.Y); }
  protected override void OnMouseUp(MouseEventArgs e) { if (!drag) return; drag = false; if (!moved && e.Clicks < 2) { once.Stop(); once.Start(); } }
  protected override void OnMouseDoubleClick(MouseEventArgs e) { once.Stop(); drag = false; Tell("grow"); }
  void Frame(byte[] d, int w) {
    if (!on) return;
    using (Bitmap b = new Bitmap(w, w, PixelFormat.Format32bppPArgb)) {
      BitmapData k = b.LockBits(new Rectangle(0, 0, w, w), ImageLockMode.WriteOnly, PixelFormat.Format32bppPArgb);
      Marshal.Copy(d, 0, k.Scan0, w * w * 4); b.UnlockBits(k);
      if (Picture(b, spot.X, spot.Y) && !shown) { shown = true; Up(); first.Set(); }
    }
  }
  static bool Fill(Stream s, byte[] b, int n) { int i = 0; while (i < n) { int r = s.Read(b, i, n - i); if (r <= 0) return false; i += r; } return true; }
  void Watch(int port, string origin) {
    try {
      using (TcpClient c = new TcpClient("127.0.0.1", port)) using (NetworkStream s = c.GetStream()) {
        s.ReadTimeout = 9000; byte[] q = Encoding.ASCII.GetBytes("GET /float HTTP/1.0\r\nHost: 127.0.0.1\r\nOrigin: " + origin + "\r\n\r\n"); s.Write(q, 0, q.Length);
        int end = 0; byte[] one1 = new byte[1]; while (end < 4) { if (!Fill(s, one1, 1)) return; end = one1[0] == (end % 2 == 0 ? 13 : 10) ? end + 1 : 0; }
        byte[] head = new byte[4], d = null;
        while (on && Fill(s, head, 4)) { int w = BitConverter.ToInt32(head, 0); if (w < 16 || w > 1024) break; if (d == null || d.Length != w * w * 4) d = new byte[w * w * 4]; if (!Fill(s, d, d.Length)) break; byte[] now = d; int side = w; Invoke(new MethodInvoker(delegate { Frame(now, side); })); }
      }
    } catch (Exception e) { trouble = e.Message; }
    if (on) { on = false; try { Invoke(new MethodInvoker(delegate { shown = false; Down(); })); } catch { } Tell("lost"); }
  }
  public static string Fly(int port, string origin, int side, bool left) {
    if (one == null) one = Start<CubeFloat>(delegate { return new CubeFloat(); });
    Rectangle a = Screen.PrimaryScreen.WorkingArea;
    if (left || spot.X == int.MinValue || !SystemInformation.VirtualScreen.Contains(new Point(spot.X + side / 2, spot.Y + side / 2))) spot = new Point(left ? a.Left + 6 : a.Right - side - 6, a.Bottom - side - 2);
    one.side = side; one.trouble = ""; one.first.Reset(); one.shown = false; one.on = true;
    Thread t = new Thread(delegate() { one.Watch(port, origin); }); t.IsBackground = true; t.Start();
    if (one.first.WaitOne(5000)) return ""; one.on = false; return one.trouble == "" ? "no picture arrived" : one.trouble;
  }
  // Moves him to a place on the screen, 0 to 1 across and down, or by a step from where he is
  public static void Go(double fx, double fy, int dx, int dy) {
    if (one == null || !one.on) return; one.Invoke(new MethodInvoker(delegate {
      Rectangle a = Screen.FromPoint(new Point(spot.X + one.side / 2, spot.Y + one.side / 2)).WorkingArea; int s = one.side;
      Point go = fx >= 0 ? new Point(a.Left + 4 + (int)((a.Width - s - 8) * fx), a.Top + 4 + (int)((a.Height - s - 8) * fy)) : new Point(Math.Max(a.Left, Math.Min(a.Right - s, spot.X + dx)), Math.Max(a.Top, Math.Min(a.Bottom - s, spot.Y + dy)));
      Point was = spot; System.Windows.Forms.Timer t = new System.Windows.Forms.Timer(); int n = 0; t.Interval = 15;
      t.Tick += delegate { n++; double k = Math.Min(1, n / 26.0); k = k * k * (3 - 2 * k); spot = new Point((int)(was.X + (go.X - was.X) * k), (int)(was.Y + (go.Y - was.Y) * k)); one.SetDesktopLocation(spot.X, spot.Y); if (n >= 26) { t.Stop(); t.Dispose(); } }; t.Start();
    }));
  }
  public static void Land() { if (one == null) return; one.on = false; one.Invoke(new MethodInvoker(delegate { one.shown = false; one.Down(); })); }
}
// Removes what the computer is playing from what the microphone hears, then listens for a voice in what is left.
// Adaptive filter in the frequency domain, 256 samples a step at 16 kHz, with a safe copy that only takes over improvements.
public class CubeEcho {
  const int B = 256, F = 512, K = 257, P = 18; const double Rate = 16000;
  readonly double[] cos = new double[F / 2], sin = new double[F / 2]; readonly int[] rev = new int[F];
  readonly double[][] xr = New(), xi = New(), wr = New(), wi = New(), gr = New(), gi = New();
  readonly double[] pow = new double[K], lastX = new double[B], er2 = new double[K], yy2 = new double[K], leak = new double[K]; int head = 0, better = 0, worse = 0, round = 0;
  double eb = 0, ef = 0, noise = 1e-7, refTop = 1e-6, hang = 0; readonly double[] recent = new double[14]; int rc = 0;
  public readonly float[] Plain = new float[B]; public double Erle, Mic, Left, Ref; public int Steps; public bool Playing;
  static double[][] New() { double[][] a = new double[P][]; for (int i = 0; i < P; i++) a[i] = new double[K]; return a; }
  public CubeEcho() {
    for (int i = 0; i < F / 2; i++) { cos[i] = System.Math.Cos(2 * System.Math.PI * i / F); sin[i] = System.Math.Sin(2 * System.Math.PI * i / F); }
    int bits = 9; for (int i = 0; i < F; i++) { int r = 0; for (int b = 0; b < bits; b++) if ((i >> b & 1) != 0) r |= 1 << (bits - 1 - b); rev[i] = r; }
    for (int k = 0; k < K; k++) { pow[k] = 1e-3; leak[k] = -3; }
  }
  void Fft(double[] r, double[] m, bool back) {
    for (int i = 0; i < F; i++) { int j = rev[i]; if (j > i) { double t = r[i]; r[i] = r[j]; r[j] = t; t = m[i]; m[i] = m[j]; m[j] = t; } }
    for (int n = 2; n <= F; n <<= 1) { int h = n / 2, st = F / n; for (int i = 0; i < F; i += n) for (int j = 0, k = 0; j < h; j++, k += st) { double c = cos[k], s = back ? sin[k] : -sin[k], a = r[i + j + h] * c - m[i + j + h] * s, b = r[i + j + h] * s + m[i + j + h] * c; r[i + j + h] = r[i + j] - a; m[i + j + h] = m[i + j] - b; r[i + j] += a; m[i + j] += b; } }
    if (back) for (int i = 0; i < F; i++) { r[i] /= F; m[i] /= F; }
  }
  readonly double[] tr = new double[F], ti = new double[F], sr = new double[F], si = new double[F], ur = new double[F], ui = new double[F];
  void Predict(double[][] ar, double[][] ai, double[] y) {
    for (int k = 0; k < K; k++) { double a = 0, b = 0; for (int p = 0; p < P; p++) { int q = (head + p) % P; a += xr[q][k] * ar[p][k] - xi[q][k] * ai[p][k]; b += xr[q][k] * ai[p][k] + xi[q][k] * ar[p][k]; } tr[k] = a; ti[k] = b; }
    for (int k = K; k < F; k++) { tr[k] = tr[F - k]; ti[k] = -ti[F - k]; }
    Fft(tr, ti, true); for (int i = 0; i < B; i++) y[i] = tr[B + i];
  }
  readonly double[] y1 = new double[B], y2 = new double[B];
  // One step: microphone in, played sound in, cleaned sound out. True when a voice has clearly been there for a while.
  public bool Step(float[] mic, float[] play, float[] clean) {
    Steps++; double px = 0, pm = 0; for (int i = 0; i < B; i++) { px += play[i] * (double)play[i]; pm += mic[i] * (double)mic[i]; } px /= B; pm /= B;
    for (int i = 0; i < B; i++) { sr[i] = lastX[i]; si[i] = 0; sr[B + i] = play[i]; si[B + i] = 0; lastX[i] = play[i]; }
    Fft(sr, si, false); head = (head + P - 1) % P; for (int k = 0; k < K; k++) { xr[head][k] = sr[k]; xi[head][k] = si[k]; }
    for (int k = 0; k < K; k++) { double s = 0; for (int p = 0; p < P; p++) s += xr[p][k] * xr[p][k] + xi[p][k] * xi[p][k]; pow[k] = s; }
    Predict(wr, wi, y1); Predict(gr, gi, y2);
    double e1 = 0, e2 = 0; for (int i = 0; i < B; i++) { double a = mic[i] - y1[i], b = mic[i] - y2[i]; e1 += a * a; e2 += b * b; } e1 /= B; e2 /= B;
    refTop = System.Math.Max(px, refTop * 0.9995); Playing = px > 1e-7 && px > refTop * 1e-4; hang = Playing ? 25 : hang - 1; bool live = hang > 0;
    // learn on the second filter
    if (live) {
      for (int i = 0; i < B; i++) { ur[i] = 0; ui[i] = 0; ur[B + i] = mic[i] - y2[i]; ui[B + i] = 0; } Fft(ur, ui, false);
      double calm = System.Math.Min(1, 4 * (pm - e2 > 0 ? (pm - e2) / (e2 + 1e-12) : 0) + 0.25);
      double floor = 1e-4 * P * F; for (int k = 0; k < K; k++) { double mu = 0.55 * calm / (pow[k] + floor + 1e-9 * F); double a = ur[k] * mu, b = ui[k] * mu; ur[k] = a; ui[k] = b; }
      int only = round++ % P;
      for (int p = 0; p < P; p++) { int q = (head + p) % P; for (int k = 0; k < K; k++) { gr[p][k] += xr[q][k] * ur[k] + xi[q][k] * ui[k]; gi[p][k] += xr[q][k] * ui[k] - xi[q][k] * ur[k]; } }
      for (int z = 0; z < 2; z++) { int p = (only + z * P / 2) % P; for (int k = 0; k < K; k++) { tr[k] = gr[p][k]; ti[k] = gi[p][k]; } for (int k = K; k < F; k++) { tr[k] = tr[F - k]; ti[k] = -ti[F - k]; } Fft(tr, ti, true); for (int i = B; i < F; i++) tr[i] = 0; for (int i = 0; i < F; i++) ti[i] = 0; Fft(tr, ti, false); for (int k = 0; k < K; k++) { gr[p][k] = tr[k]; gi[p][k] = ti[k]; } }
      eb = 0.85 * eb + 0.15 * e2; ef = 0.85 * ef + 0.15 * e1;
      better = eb < ef * 0.93 ? better + 1 : 0; worse = eb > ef * 2.5 || eb > pm * 4 + 1e-6 ? worse + 1 : 0;
      if (better > 5) { for (int p = 0; p < P; p++) { System.Array.Copy(gr[p], wr[p], K); System.Array.Copy(gi[p], wi[p], K); } ef = eb; better = 0; }
      if (worse > 30) { for (int p = 0; p < P; p++) { System.Array.Copy(wr[p], gr[p], K); System.Array.Copy(wi[p], gi[p], K); } eb = ef; worse = 0; }
    }
    // what is left, with the last traces of the music turned down, band by band
    for (int i = 0; i < B; i++) { sr[i] = prevE[i]; ur[i] = prevY[i]; double e = mic[i] - y1[i]; sr[B + i] = e; ur[B + i] = y1[i]; prevE[i] = e; prevY[i] = y1[i]; Plain[i] = (float)e; }
    for (int i = 0; i < F; i++) { double w = win[i]; sr[i] *= w; ur[i] *= w; si[i] = 0; ui[i] = 0; } Fft(sr, si, false); Fft(ur, ui, false);
    double hot = 0, all = 0, wide = 1e-10; int bands = 0; for (int k = 3; k < 120; k++) wide += (ur[k] * ur[k] + ui[k] * ui[k]) / 117; wideS = System.Math.Max(wide, wideS * 0.75 + wide * 0.25); wide = wideS;
    for (int k = 0; k < K; k++) {
      double pe = sr[k] * sr[k] + si[k] * si[k], py = ur[k] * ur[k] + ui[k] * ui[k]; er2[k] = 0.6 * er2[k] + 0.4 * pe; yy2[k] = System.Math.Max(py, 0.72 * yy2[k] + 0.28 * py);
      // learns how much music usually gets through in this band, also what cheap speakers add by distorting
      if (live && yy2[k] > 1e-10) { double r = System.Math.Log(er2[k] / yy2[k] + 1e-9), st = Steps < 300 ? 0.12 : 0.014; leak[k] += r > leak[k] ? st * 0.86 : -st * 0.14 * (r < leak[k] - 1.5 ? 3 : 1); double w2 = System.Math.Log(er2[k] / wide + 1e-9); far[k] += w2 > far[k] ? st * 0.9 : -st * 0.1 * (w2 < far[k] - 1.5 ? 3 : 1); }
      double back = live ? System.Math.Max(System.Math.Exp(leak[k]) * yy2[k], 0.7 * System.Math.Exp(far[k]) * wide) : 0, own = floorK[k]; floorK[k] += (er2[k] < own ? 0.1 : 0.0012) * (er2[k] - own);
      double over = er2[k] / (Margin * back + 2.5 * floorK[k] + 1e-12), g = System.Math.Max(0.06, 1 - (0.9 * back + 0.8 * floorK[k]) / (er2[k] + 1e-12)); gain[k] = 0.5 * gain[k] + 0.5 * g; sr[k] *= gain[k]; si[k] *= gain[k];
      if (k >= 5 && k <= 112) { bands++; if (over > 1.7) hot++; all += System.Math.Min(6, System.Math.Log(over + 1e-3)); }
    }
    for (int k = K; k < F; k++) { sr[k] = sr[F - k]; si[k] = -si[F - k]; } Fft(sr, si, true);
    double pl = 0; for (int i = 0; i < B; i++) { double v = tail[i] + sr[i] * win[i]; tail[i] = sr[B + i] * win[B + i]; clean[i] = (float)v; pl += v * v; } pl /= B;
    noise += (pl < noise ? 0.2 : 0.002) * (pl - noise); Mic = pm; Ref = px; Left = pl; Erle += 0.02 * (10 * System.Math.Log10((pm + 1e-12) / (e1 + 1e-12)) - Erle);
    double share = hot / bands; Share = share; recent[rc++ % recent.Length] = share > Need && pl > noise * 6 && pl > 2e-8 ? 1 : 0; double sum = 0; foreach (double v in recent) sum += v;
    return Steps > 190 && live && sum >= 8;
  }
  double wideS = 0; readonly double[] far = Fill(-3); public double Need = 0.27, Share, Margin = 1.5; public void Calm() { for (int i = 0; i < recent.Length; i++) recent[i] = 0; }
  readonly double[] prevE = new double[B], prevY = new double[B], tail = new double[B], floorK = Fill(1e-6), gain = Fill(1), win = Hann();
  static double[] Fill(double v) { double[] a = new double[K]; for (int i = 0; i < K; i++) a[i] = v; return a; }
  static double[] Hann() { double[] a = new double[F]; for (int i = 0; i < F; i++) a[i] = System.Math.Sqrt(0.5 - 0.5 * System.Math.Cos(2 * System.Math.PI * (i + 0.5) / F)); return a; }
}
// Remembers the last seconds twice, as the microphone gave it and with the music taken out, and hands back the clearer one from where the voice began.
public class CubeLead {
  const int Size = 256 * 640; readonly float[] a = new float[Size], b = new float[Size]; readonly double[] pa = new double[640], pb = new double[640]; long n = 0; public string Pick = ""; public double Up; public int Live = 0; // Live: steps since the music began
  public void Add(float[] m, float[] c) { double x = 0, y = 0; int o = (int)(n % 640) * 256; for (int i = 0; i < 256; i++) { a[o + i] = m[i]; b[o + i] = c[i]; x += m[i] * m[i]; y += c[i] * c[i]; } pa[n % 640] = x / 256 + 1e-10; pb[n % 640] = y / 256 + 1e-10; n++; }
  static double At(double[] p, long from, long to, double part) { int k = (int)(to - from); double[] v = new double[k]; for (int i = 0; i < k; i++) v[i] = p[(from + i) % 640]; System.Array.Sort(v); return v[(int)(part * (k - 1))]; }
  public float[] Take() {
    long old = System.Math.Max(0, n - System.Math.Min(630, System.Math.Max(Live, 60))), near = System.Math.Max(old, n - 24); double fa = At(pa, old, n, 0.4), fb = At(pb, old, n, 0.4), da = 10 * System.Math.Log10(At(pa, near, n, 0.85) / fa), db = 10 * System.Math.Log10(At(pb, near, n, 0.85) / fb);
    bool raw = da >= 22 || da >= db - 3; Up = raw ? da : System.Math.Min(db, da + 8); double[] p = raw ? pa : pb; double line = (raw ? fa : fb) * 3; Pick = (raw ? "microphone" : "cleaned") + ", voice above music " + da.ToString("0", System.Globalization.CultureInfo.InvariantCulture) + " and " + db.ToString("0", System.Globalization.CultureInfo.InvariantCulture) + " dB";
    long at = n - 1; int still = 0; long first = n - 40; while (at > old && n - at < 280) { if (p[at % 640] > line) { still = 0; first = System.Math.Min(first, at); } else still++; if (still > 32 && n - at > 40) break; at--; }
    if (still <= 32 && n - first > 200) first = n - 150; first = System.Math.Max(old, first - 16); int len = (int)(n - first) * 256; float[] r = new float[len], src = raw ? a : b; for (int i = 0; i < len; i++) r[i] = src[(int)(((first * 256) + i) % Size)]; return r;
  }
}
// Records two things at the same moment: the microphone and what the computer is playing. Nothing is stored or sent anywhere.
public class CubeEar {
  [System.Runtime.InteropServices.ComImport, System.Runtime.InteropServices.Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class Maker { }
  [System.Runtime.InteropServices.ComImport, System.Runtime.InteropServices.Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), System.Runtime.InteropServices.InterfaceType(System.Runtime.InteropServices.ComInterfaceType.InterfaceIsIUnknown)]
  interface IMaker { [System.Runtime.InteropServices.PreserveSig] int No1(int a, int b, out System.IntPtr c); [System.Runtime.InteropServices.PreserveSig] int GetDefault(int flow, int role, out IDev d); }
  [System.Runtime.InteropServices.ComImport, System.Runtime.InteropServices.Guid("D666063F-1587-4E43-81F1-B948E807363F"), System.Runtime.InteropServices.InterfaceType(System.Runtime.InteropServices.ComInterfaceType.InterfaceIsIUnknown)]
  interface IDev { [System.Runtime.InteropServices.PreserveSig] int Activate(ref System.Guid id, int ctx, System.IntPtr p, [System.Runtime.InteropServices.MarshalAs(System.Runtime.InteropServices.UnmanagedType.IUnknown)] out object o); }
  [System.Runtime.InteropServices.ComImport, System.Runtime.InteropServices.Guid("1CB9AD4C-DBFA-4C32-B178-C2F568A703B2"), System.Runtime.InteropServices.InterfaceType(System.Runtime.InteropServices.ComInterfaceType.InterfaceIsIUnknown)]
  interface IClient {
    [System.Runtime.InteropServices.PreserveSig] int Initialize(int mode, uint flags, long len, long period, System.IntPtr format, System.IntPtr session);
    [System.Runtime.InteropServices.PreserveSig] int BufferSize(out uint n); [System.Runtime.InteropServices.PreserveSig] int Latency(out long t); [System.Runtime.InteropServices.PreserveSig] int Padding(out uint n);
    [System.Runtime.InteropServices.PreserveSig] int Supported(int mode, System.IntPtr f, out System.IntPtr near); [System.Runtime.InteropServices.PreserveSig] int MixFormat(out System.IntPtr f); [System.Runtime.InteropServices.PreserveSig] int Period(out long a, out long b);
    [System.Runtime.InteropServices.PreserveSig] int Start(); [System.Runtime.InteropServices.PreserveSig] int Stop(); [System.Runtime.InteropServices.PreserveSig] int Reset(); [System.Runtime.InteropServices.PreserveSig] int SetEvent(System.IntPtr e);
    [System.Runtime.InteropServices.PreserveSig] int GetService(ref System.Guid id, [System.Runtime.InteropServices.MarshalAs(System.Runtime.InteropServices.UnmanagedType.IUnknown)] out object o);
  }
  [System.Runtime.InteropServices.ComImport, System.Runtime.InteropServices.Guid("C8ADBD64-E71E-48A0-A4DE-185C395CD317"), System.Runtime.InteropServices.InterfaceType(System.Runtime.InteropServices.ComInterfaceType.InterfaceIsIUnknown)]
  interface ICapture { [System.Runtime.InteropServices.PreserveSig] int GetBuffer(out System.IntPtr data, out uint frames, out uint flags, out ulong pos, out ulong when); [System.Runtime.InteropServices.PreserveSig] int ReleaseBuffer(uint frames); [System.Runtime.InteropServices.PreserveSig] int NextPacket(out uint frames); }
  [System.Runtime.InteropServices.ComImport, System.Runtime.InteropServices.Guid("726778CD-F60A-4eda-82DE-E47610CD78AA"), System.Runtime.InteropServices.InterfaceType(System.Runtime.InteropServices.ComInterfaceType.InterfaceIsIUnknown)]
  interface IClient2 {
    [System.Runtime.InteropServices.PreserveSig] int A1(); [System.Runtime.InteropServices.PreserveSig] int A2(); [System.Runtime.InteropServices.PreserveSig] int A3(); [System.Runtime.InteropServices.PreserveSig] int A4(); [System.Runtime.InteropServices.PreserveSig] int A5(); [System.Runtime.InteropServices.PreserveSig] int A6(); [System.Runtime.InteropServices.PreserveSig] int A7(); [System.Runtime.InteropServices.PreserveSig] int A8(); [System.Runtime.InteropServices.PreserveSig] int A9(); [System.Runtime.InteropServices.PreserveSig] int A10(); [System.Runtime.InteropServices.PreserveSig] int A11(); [System.Runtime.InteropServices.PreserveSig] int A12();
    [System.Runtime.InteropServices.PreserveSig] int Offload(int category, out int able); [System.Runtime.InteropServices.PreserveSig] int Properties(System.IntPtr p);
  }
  [System.Runtime.InteropServices.ComImport, System.Runtime.InteropServices.Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), System.Runtime.InteropServices.InterfaceType(System.Runtime.InteropServices.ComInterfaceType.InterfaceIsIUnknown)]
  interface ILoud {
    [System.Runtime.InteropServices.PreserveSig] int A1(System.IntPtr p); [System.Runtime.InteropServices.PreserveSig] int A2(System.IntPtr p); [System.Runtime.InteropServices.PreserveSig] int A3(out uint n); [System.Runtime.InteropServices.PreserveSig] int A4(float db, System.IntPtr c); [System.Runtime.InteropServices.PreserveSig] int Set(float v, System.IntPtr c); [System.Runtime.InteropServices.PreserveSig] int A6(out float db); [System.Runtime.InteropServices.PreserveSig] int Get(out float v);
    [System.Runtime.InteropServices.PreserveSig] int A8(uint c, float v, System.IntPtr x); [System.Runtime.InteropServices.PreserveSig] int A9(uint c, float v, System.IntPtr x); [System.Runtime.InteropServices.PreserveSig] int A10(uint c, out float v); [System.Runtime.InteropServices.PreserveSig] int A11(uint c, out float v); [System.Runtime.InteropServices.PreserveSig] int Mute([System.Runtime.InteropServices.MarshalAs(System.Runtime.InteropServices.UnmanagedType.Bool)] bool m, System.IntPtr c); [System.Runtime.InteropServices.PreserveSig] int Muted([System.Runtime.InteropServices.MarshalAs(System.Runtime.InteropServices.UnmanagedType.Bool)] out bool m);
  }
  // The loudness of the whole computer. to and by in percent, below -900 means leave it; mute 1 on, 0 off, -1 leave it. Returns percent, or -1; Quiet tells if it is muted.
  public static bool Quiet;
  public static int Volume(double to, double by, int mute) {
    IDev d; if (((IMaker)new Maker()).GetDefault(0, 1, out d) < 0) return -1; object o; System.Guid g = typeof(ILoud).GUID; if (d.Activate(ref g, 23, System.IntPtr.Zero, out o) < 0) return -1; ILoud l = (ILoud)o; float v; if (l.Get(out v) < 0) return -1;
    if (to > -900 || by > -900) { double n = to > -900 ? to / 100 : v + by / 100; n = System.Math.Max(0, System.Math.Min(1, n)); if (l.Set((float)n, System.IntPtr.Zero) < 0) return -1; if (n > 0 && mute < 0) l.Mute(false, System.IntPtr.Zero); }
    if (mute >= 0) l.Mute(mute == 1, System.IntPtr.Zero); l.Get(out v); l.Muted(out Quiet); return (int)System.Math.Round(v * 100);
  }
  // Other programs' loudness: music goes down while he talks and comes back after. A watchdog brings it back even if nobody asks.
  [System.Runtime.InteropServices.ComImport, System.Runtime.InteropServices.Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), System.Runtime.InteropServices.InterfaceType(System.Runtime.InteropServices.ComInterfaceType.InterfaceIsIUnknown)] interface ISessions { [System.Runtime.InteropServices.PreserveSig] int A1(System.IntPtr a, uint b, out System.IntPtr c); [System.Runtime.InteropServices.PreserveSig] int A2(System.IntPtr a, uint b, out System.IntPtr c); [System.Runtime.InteropServices.PreserveSig] int All(out ISessionList l); }
  [System.Runtime.InteropServices.ComImport, System.Runtime.InteropServices.Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), System.Runtime.InteropServices.InterfaceType(System.Runtime.InteropServices.ComInterfaceType.InterfaceIsIUnknown)] interface ISessionList { [System.Runtime.InteropServices.PreserveSig] int Count(out int n); [System.Runtime.InteropServices.PreserveSig] int Get(int i, [System.Runtime.InteropServices.MarshalAs(System.Runtime.InteropServices.UnmanagedType.IUnknown)] out object s); }
  [System.Runtime.InteropServices.ComImport, System.Runtime.InteropServices.Guid("bfb7ff88-7239-4fc9-8fa2-07c950be9c6d"), System.Runtime.InteropServices.InterfaceType(System.Runtime.InteropServices.ComInterfaceType.InterfaceIsIUnknown)] interface ISession { [System.Runtime.InteropServices.PreserveSig] int B1(out int a); [System.Runtime.InteropServices.PreserveSig] int B2(out System.IntPtr a); [System.Runtime.InteropServices.PreserveSig] int B3(System.IntPtr a, System.IntPtr b); [System.Runtime.InteropServices.PreserveSig] int B4(out System.IntPtr a); [System.Runtime.InteropServices.PreserveSig] int B5(System.IntPtr a, System.IntPtr b); [System.Runtime.InteropServices.PreserveSig] int B6(out System.Guid a); [System.Runtime.InteropServices.PreserveSig] int B7(System.IntPtr a, System.IntPtr b); [System.Runtime.InteropServices.PreserveSig] int B8(System.IntPtr a); [System.Runtime.InteropServices.PreserveSig] int B9(System.IntPtr a); [System.Runtime.InteropServices.PreserveSig] int B10(out System.IntPtr a); [System.Runtime.InteropServices.PreserveSig] int B11(out System.IntPtr a); [System.Runtime.InteropServices.PreserveSig] int Process(out uint pid); }
  [System.Runtime.InteropServices.ComImport, System.Runtime.InteropServices.Guid("87CE5498-68D6-44E5-9215-6DA47EF883D8"), System.Runtime.InteropServices.InterfaceType(System.Runtime.InteropServices.ComInterfaceType.InterfaceIsIUnknown)] interface ISimple { [System.Runtime.InteropServices.PreserveSig] int Set(float v, System.IntPtr c); [System.Runtime.InteropServices.PreserveSig] int Get(out float v); }
  static readonly System.Collections.Generic.Dictionary<uint, float> before = new System.Collections.Generic.Dictionary<uint, float>(); static readonly object duckGate = new object(); static System.Threading.Timer duckBack; static readonly System.Guid SessId = new System.Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F");
  // One program's own loudness, in percent, as in the Windows volume mixer. The rest of the computer stays as it is
  public static int App(string want, double to) {
    lock (duckGate) {
      int hit = 0; IDev d; if (((IMaker)new Maker()).GetDefault(0, 1, out d) < 0) return 0; object o; System.Guid g = SessId; if (d.Activate(ref g, 23, System.IntPtr.Zero, out o) < 0) return 0; ISessionList l; if (((ISessions)o).All(out l) < 0) return 0; int n; l.Count(out n); float x = (float)System.Math.Max(0, System.Math.Min(1, to / 100));
      for (int i = 0; i < n; i++) { object s; if (l.Get(i, out s) < 0 || s == null) continue; uint pid = 0; string name = ""; try { ((ISession)s).Process(out pid); name = System.Diagnostics.Process.GetProcessById((int)pid).ProcessName.ToLowerInvariant(); } catch { continue; } if (name != want) continue; ISimple v = s as ISimple; if (v == null) continue; if (before.ContainsKey(pid)) { before[pid] = x; v.Set(x * 0.28f, System.IntPtr.Zero); } else v.Set(x, System.IntPtr.Zero); hit++; }
      return hit;
    }
  }
  // Silence for one program while its song is being looked up
  static System.Threading.Timer hush;
  public static void Hush(string who, bool on) {
    if (hush != null) { System.Threading.ManualResetEvent w = new System.Threading.ManualResetEvent(false); if (hush.Dispose(w)) w.WaitOne(500); hush = null; }
    if (on) hush = new System.Threading.Timer(delegate { try { App(who, 0); } catch { } }, null, 0, 80);
  }
  [System.Runtime.InteropServices.ComImport, System.Runtime.InteropServices.Guid("C02216F6-8C67-4B5B-9D00-D008E73E0064"), System.Runtime.InteropServices.InterfaceType(System.Runtime.InteropServices.ComInterfaceType.InterfaceIsIUnknown)] interface IPeak { [System.Runtime.InteropServices.PreserveSig] int Now(out float v); }
  // How loud one program is, many times a second, so the cube can move with the real song. Only a number, no sound.
  static int beatRun;
  public static void Beat(string who, int ms) {
    int me = ++beatRun; System.Threading.Thread th = new System.Threading.Thread(delegate() { try {
      System.Collections.Generic.List<IPeak> all = new System.Collections.Generic.List<IPeak>(); int begin = System.Environment.TickCount, looked = -9999;
      while (me == beatRun && System.Environment.TickCount - begin < ms) {
        int now = System.Environment.TickCount;
        if (all.Count == 0 && now - looked > 150) { looked = now; IDev d; object o; System.Guid g = SessId; ISessionList l; int n; if (((IMaker)new Maker()).GetDefault(0, 1, out d) >= 0 && d.Activate(ref g, 23, System.IntPtr.Zero, out o) >= 0 && ((ISessions)o).All(out l) >= 0) { l.Count(out n); for (int i = 0; i < n; i++) { object s; if (l.Get(i, out s) < 0 || s == null) continue; uint pid = 0; string name = ""; try { ((ISession)s).Process(out pid); name = System.Diagnostics.Process.GetProcessById((int)pid).ProcessName.ToLowerInvariant(); } catch { continue; } IPeak p = s as IPeak; if (name == who && p != null) all.Add(p); } } }
        float top = 0; foreach (IPeak p in all) { float v; if (p.Now(out v) >= 0 && v > top) top = v; }
        Tell("{\"event\":\"level\",\"v\":" + top.ToString("0.0000", System.Globalization.CultureInfo.InvariantCulture) + "}"); System.Threading.Thread.Sleep(14);
      } } catch { } }); th.IsBackground = true; th.Start();
  }
  public static int Duck(bool on) {
    lock (duckGate) {
      int hit = 0; if (!on && before.Count == 0) return 0; IDev d; if (((IMaker)new Maker()).GetDefault(0, 1, out d) < 0) return 0; object o; System.Guid g = SessId; if (d.Activate(ref g, 23, System.IntPtr.Zero, out o) < 0) return 0; ISessionList l; if (((ISessions)o).All(out l) < 0) return 0; int n; l.Count(out n);
      for (int i = 0; i < n; i++) { object s; if (l.Get(i, out s) < 0 || s == null) continue; uint pid = 0; try { ((ISession)s).Process(out pid); } catch { continue; } if (pid == 0) continue; ISimple v = s as ISimple; if (v == null) continue; float now;
        if (on) { string name = ""; try { name = System.Diagnostics.Process.GetProcessById((int)pid).ProcessName.ToLowerInvariant(); } catch { continue; } if (name == "msedge" || name == "node" || before.ContainsKey(pid) || v.Get(out now) < 0) continue; before[pid] = now; v.Set(now * 0.28f, System.IntPtr.Zero); hit++; }
        else if (before.ContainsKey(pid)) { v.Set(before[pid], System.IntPtr.Zero); hit++; } }
      if (!on) before.Clear(); if (duckBack != null) { duckBack.Dispose(); duckBack = null; } if (on) duckBack = new System.Threading.Timer(delegate { try { Duck(false); } catch { } }, null, 25000, -1); return hit;
    }
  }
  // One sound stream, turned into 16000 mono samples a second on a shared clock
  class Line {
    const int Size = 1 << 17; readonly float[] ring = new float[Size]; public long Wrote = -1; readonly IClient client; readonly ICapture cap; readonly int ch, bits, rate; readonly bool real; readonly double[] past; double phase; int at; readonly int taps; readonly double ratio; readonly double[] shape;
    static void Ok(int hr, string what) { if (hr < 0) throw new System.Exception(what + " 0x" + hr.ToString("X8")); }
    public Line(int flow, uint flags) : this(flow, flags, false) { }
    // plain: ask Windows for the microphone without its own filters, which push voices down while something plays
    public Line(int flow, uint flags, bool plain) {
      IDev d; Ok(((IMaker)new Maker()).GetDefault(flow, 0, out d), flow == 0 ? "speaker" : "microphone"); object o; System.Guid g = typeof(IClient).GUID; Ok(d.Activate(ref g, 23, System.IntPtr.Zero, out o), "activate"); client = (IClient)o;
      if (plain) { System.IntPtr q = System.Runtime.InteropServices.Marshal.AllocCoTaskMem(16); System.Runtime.InteropServices.Marshal.WriteInt32(q, 0, 16); System.Runtime.InteropServices.Marshal.WriteInt32(q, 4, 0); System.Runtime.InteropServices.Marshal.WriteInt32(q, 8, 0); System.Runtime.InteropServices.Marshal.WriteInt32(q, 12, 1); int hr = ((IClient2)o).Properties(q); System.Runtime.InteropServices.Marshal.FreeCoTaskMem(q); Ok(hr, "plain microphone"); }
      System.IntPtr f; Ok(client.MixFormat(out f), "format"); int tag = System.Runtime.InteropServices.Marshal.ReadInt16(f, 0) & 0xFFFF; ch = System.Runtime.InteropServices.Marshal.ReadInt16(f, 2); rate = System.Runtime.InteropServices.Marshal.ReadInt32(f, 4); bits = System.Runtime.InteropServices.Marshal.ReadInt16(f, 14);
      if (tag == 0xFFFE) tag = System.Runtime.InteropServices.Marshal.ReadInt16(f, 24) & 0xFFFF; real = tag == 3; Ok(client.Initialize(0, flags, 2000000, 0, f, System.IntPtr.Zero), "initialize"); System.Runtime.InteropServices.Marshal.FreeCoTaskMem(f);
      System.Guid c = typeof(ICapture).GUID; Ok(client.GetService(ref c, out o), "service"); cap = (ICapture)o; ratio = rate / 16000.0; taps = (int)System.Math.Ceiling(16 * ratio) * 2; past = new double[taps]; shape = new double[taps * 32 + 33];
      for (int i = 0; i < shape.Length; i++) { double x = (i / 32.0 - taps / 2.0) / ratio * 0.92, w = 0.5 - 0.5 * System.Math.Cos(2 * System.Math.PI * i / (shape.Length - 1.0)); shape[i] = w * (System.Math.Abs(x) < 1e-9 ? 1 : System.Math.Sin(System.Math.PI * x) / (System.Math.PI * x)) / ratio * 0.92; }
      Ok(client.Start(), "start");
    }
    public string About { get { return rate + "/" + ch + (real ? "f" : "i") + bits; } }
    void Put(float v) { ring[Wrote & (Size - 1)] = v; Wrote++; }
    public void Fill(long to) { while (Wrote >= 0 && Wrote < to) Put(0); }
    public float Get(long i) { return Wrote < 0 || i < 0 || i >= Wrote || i < Wrote - Size + 1 ? 0 : ring[i & (Size - 1)]; }
    public void Pull(long zero) {
      uint n; while (cap.NextPacket(out n) >= 0 && n > 0) {
        System.IntPtr p; uint got, fl; ulong pos, when; if (cap.GetBuffer(out p, out got, out fl, out pos, out when) < 0) return;
        long idx = (long)(((long)when - zero) * 0.0016); if (Wrote < 0) Wrote = System.Math.Max(0, idx); else if (idx > Wrote + 400) Fill(idx);
        bool quiet = (fl & 2) != 0; int step = bits / 8 * ch;
        for (int i = 0; i < got; i++) {
          double v = 0; if (!quiet) { for (int c = 0; c < System.Math.Min(ch, 2); c++) { int q = i * step + c * (bits / 8); v += real ? System.BitConverter.ToSingle(System.BitConverter.GetBytes(System.Runtime.InteropServices.Marshal.ReadInt32(p, q)), 0) : bits == 16 ? System.Runtime.InteropServices.Marshal.ReadInt16(p, q) / 32768.0 : bits == 32 ? System.Runtime.InteropServices.Marshal.ReadInt32(p, q) / 2147483648.0 : (System.Runtime.InteropServices.Marshal.ReadInt16(p, q + 1)) / 32768.0; } v /= System.Math.Min(ch, 2); }
          past[at] = v; at = (at + 1) % taps; phase += 1; if (phase >= ratio) { phase -= ratio; double s = 0; for (int t = 0; t < taps; t++) s += past[(at + taps - 1 - t) % taps] * shape[(int)((t + phase) * 32)]; Put((float)s); }
        }
        cap.ReleaseBuffer(got);
      }
    }
    // Writes everything the speaker plays into a sound file, in time, with silence where nothing plays
    public int Rate { get { return rate; } }
    public void Tape(long zero, System.IO.BinaryWriter w, ref long frames, ref int top) {
      uint n; while (cap.NextPacket(out n) >= 0 && n > 0) {
        System.IntPtr p; uint got, fl; ulong pos, when; if (cap.GetBuffer(out p, out got, out fl, out pos, out when) < 0) return;
        long idx = (long)(((long)when - zero) * (rate / 1e7)); if (idx > frames + rate / 25) Still(w, ref frames, idx); bool quiet = (fl & 2) != 0; int step = bits / 8 * ch;
        for (int i = 0; i < got; i++) { for (int c = 0; c < 2; c++) { int s = 0; if (!quiet) { int q = i * step + System.Math.Min(c, ch - 1) * (bits / 8); double v = real ? System.BitConverter.ToSingle(System.BitConverter.GetBytes(System.Runtime.InteropServices.Marshal.ReadInt32(p, q)), 0) : bits == 16 ? System.Runtime.InteropServices.Marshal.ReadInt16(p, q) / 32768.0 : System.Runtime.InteropServices.Marshal.ReadInt32(p, q) / 2147483648.0; s = (int)System.Math.Max(-32767, System.Math.Min(32767, v * 32767)); if (s > top) top = s; } w.Write((short)s); } frames++; }
        cap.ReleaseBuffer(got);
      }
    }
    public void Still(System.IO.BinaryWriter w, ref long frames, long to) { byte[] none = new byte[4096]; while (frames < to) { int k = (int)System.Math.Min(1024, to - frames); w.Write(none, 0, k * 4); frames += k; } }
    public void Stop() { try { client.Stop(); System.Runtime.InteropServices.Marshal.ReleaseComObject(cap); System.Runtime.InteropServices.Marshal.ReleaseComObject(client); } catch { } }
  }
  [System.Runtime.InteropServices.DllImport("kernel32.dll")] static extern bool QueryPerformanceCounter(out long v);
  [System.Runtime.InteropServices.DllImport("kernel32.dll")] static extern bool QueryPerformanceFrequency(out long v);
  static long Now() { long a, b; QueryPerformanceCounter(out a); QueryPerformanceFrequency(out b); return (long)(a * (1e7 / b)); }
  // Records the computer's own sound for a screen recording
  static volatile bool taping; static System.Threading.Thread tape; public static string TapeWhy = ""; public static double TapeAt = 0; public static int TapeTop = 0;
  static void Head(System.IO.BinaryWriter w, int rate, long bytes) { uint b = (uint)System.Math.Min(4294967000L, bytes); w.Write(new char[] { 'R', 'I', 'F', 'F' }); w.Write(b + 36); w.Write("WAVEfmt ".ToCharArray()); w.Write(16); w.Write((short)1); w.Write((short)2); w.Write(rate); w.Write(rate * 4); w.Write((short)4); w.Write((short)16); w.Write("data".ToCharArray()); w.Write(b); }
  public static bool TapeOn(string file) {
    if (taping) return false; TapeWhy = ""; TapeTop = 0; TapeAt = 0; taping = true; System.Threading.ManualResetEvent up = new System.Threading.ManualResetEvent(false);
    tape = new System.Threading.Thread(delegate() {
      Line l = null; System.IO.BinaryWriter w = null; long frames = 0, zero = 0; int top = 0, rate = 48000; try {
        l = new Line(0, 0x20000); rate = l.Rate; w = new System.IO.BinaryWriter(new System.IO.FileStream(file, System.IO.FileMode.Create, System.IO.FileAccess.Write, System.IO.FileShare.Read, 1 << 18)); Head(w, rate, 0);
        zero = Now(); TapeAt = (System.DateTime.UtcNow - new System.DateTime(1970, 1, 1)).TotalSeconds; up.Set();
        while (taping) { l.Tape(zero, w, ref frames, ref top); System.Threading.Thread.Sleep(20); }
        l.Tape(zero, w, ref frames, ref top); l.Still(w, ref frames, (long)((Now() - zero) * (rate / 1e7)));
      } catch (System.Exception x) { TapeWhy = x.Message; } finally { taping = false; TapeTop = top; if (l != null) l.Stop(); if (w != null) { try { w.Flush(); w.BaseStream.Position = 0; Head(w, rate, frames * 4); w.Close(); } catch { } } up.Set(); }
    }); tape.IsBackground = true; tape.Priority = System.Threading.ThreadPriority.AboveNormal; tape.Start(); up.WaitOne(4000); return TapeAt > 0;
  }
  public static bool TapeOff() { if (tape == null) return false; taping = false; bool ok = tape.Join(6000); tape = null; return ok && TapeWhy == ""; }
  static volatile bool on; static System.Threading.Thread t; static readonly object gate = new object(); const int Ahead = 320, Late = 1600;
  static void Tell(string s) { lock (gate) { System.Console.Out.WriteLine(s); System.Console.Out.Flush(); } }
  static string N(double v) { return v.ToString("0.0", System.Globalization.CultureInfo.InvariantCulture); }
  public static void Set(bool want) { on = want; if (!want || (t != null && t.IsAlive)) return; t = new System.Threading.Thread(Work); t.IsBackground = true; t.Priority = System.Threading.ThreadPriority.AboveNormal; t.Start(); }
  static short To16(float v) { return (short)System.Math.Max(-32767, System.Math.Min(32767, v * 32767)); }
  static string B64(short[] s) { byte[] b = new byte[s.Length * 2]; System.Buffer.BlockCopy(s, 0, b, 0, b.Length); return System.Convert.ToBase64String(b); }
  static void Work() {
    Line mic = null, play = null, bare = null; try {
      long zero = Now(); play = new Line(0, 0x20000); mic = new Line(1, 0); string bareWhy = ""; try { bare = new Line(1, 0, true); } catch (System.Exception x) { bareWhy = x.Message; }
      CubeEcho e = new CubeEcho(), e2 = new CubeEcho(); float[] m2 = new float[256], c2 = new float[256]; short[] s1 = new short[1536], s2 = new short[1536]; int fill = 0; float[] m = new float[256], p = new float[256], c = new float[256]; CubeLead lead = new CubeLead(); long done = 0; int mute = 0, idle = 0, still = 0, again = 0; bool first = true;
      Tell("{\"event\":\"ear\",\"note\":\"listening through the music, speaker " + play.About + ", microphone " + mic.About + (bare != null ? ", plain microphone " + bare.About : ", no plain microphone: " + bareWhy.Replace("\\", "/").Replace("\"", "'")) + "\"}");
      while (idle < 1500) {
        idle = on ? 0 : idle + 1; mic.Pull(zero); play.Pull(zero); if (bare != null) bare.Pull(zero); long now = (long)((Now() - zero) * 0.0016); if (first) { done = now; first = false; }
        while (done + 256 + Ahead + Late < now) {
          for (int i = 0; i < 256; i++) { m[i] = mic.Get(done + i); p[i] = play.Get(done + i + Ahead); } if (bare != null) for (int i = 0; i < 256; i++) m2[i] = bare.Get(done + i); done += 256; bool v = e.Step(m, p, c); lead.Add(m, c); if (bare != null) e2.Step(m2, p, c2);
          // the wake word model hears both microphones with the music taken out, all the time
          for (int i = 0; i < 256; i++) { s1[fill + i] = To16(e.Plain[i]); s2[fill + i] = bare != null ? To16(e2.Plain[i]) : (short)0; } fill += 256; if (fill == 1536) { fill = 0; if (on) Tell("{\"event\":\"pcm\",\"a\":\"" + B64(s1) + "\",\"b\":\"" + (bare != null ? B64(s2) : "") + "\"}"); }
          if (mute > 0) mute--; if (e.Steps % 625 == 0 && on) Tell("{\"event\":\"ear\",\"note\":\"music removed " + N(e.Erle) + " dB, microphone " + N(10 * System.Math.Log10(e.Mic + 1e-12)) + ", music " + N(10 * System.Math.Log10(e.Ref + 1e-12)) + ", left " + N(10 * System.Math.Log10(e.Left + 1e-12)) + (bare != null ? ", plain microphone " + N(10 * System.Math.Log10(e2.Mic + 1e-12)) + " with " + N(e2.Erle) + " dB removed" : "") + "\"}");
          if (e.Playing) { still = 0; lead.Live++; } else if (++still > 30) { lead.Live = 0; again = 0; }
          if (again > 0) again--; bool second = again == 62 || again == 1;
          if (v && lead.Live < 75) { e.Calm(); v = false; } // the first second of a song is no voice
          if ((v && mute == 0 || second) && on) { if (!second) { mute = 160; again = 121; } e.Calm(); float[] w = lead.Take(); byte[] b = new byte[w.Length * 2]; for (int i = 0; i < w.Length; i++) { short s = (short)System.Math.Max(-32767, System.Math.Min(32767, w[i] * 32767)); b[i * 2] = (byte)s; b[i * 2 + 1] = (byte)(s >> 8); } Tell("{\"event\":\"voice\",\"share\":" + N(e.Share * 100) + ",\"up\":" + N(lead.Up) + ",\"part\":" + (second ? 2 : 1) + ",\"pick\":\"" + lead.Pick + "\",\"clean\":\"" + System.Convert.ToBase64String(b) + "\"}"); }
        }
        System.Threading.Thread.Sleep(12);
      }
    } catch (System.Exception x) { Tell("{\"event\":\"noear\",\"why\":\"" + x.Message.Replace("\\", "/").Replace("\"", "'").Replace("\r", " ").Replace("\n", " ") + "\"}"); } finally { if (bare != null) bare.Stop(); if (mic != null) mic.Stop(); if (play != null) play.Stop(); }
  }
}
'@

$drop = 'by', 'the', 'a', 'song', 'songs', 'music', 'from', 'and', 'of', 'feat', 'some'
function Get-Tokens([string]$s) {
    $w = @(($s.ToLowerInvariant() -replace "['\u2019]", '' -replace '[^\p{L}\p{Nd}\p{M}]+', ' ').Trim() -split ' ' | Where-Object { $_ })
    $k = @($w | Where-Object { $drop -notcontains $_ })
    if ($k.Count) { return $k }
    return $w
}
# Which "Play ..." button fits the request best. Returns its index, or -1
function Select-Song([string[]]$names, [string]$want) {
    $q = @(Get-Tokens $want); $best = -1; $top = 0.0
    for ($i = 0; $i -lt $names.Count; $i++) {
        if ($names[$i] -notmatch '^(?:Play|Pause) (.+)$') { continue }
        $full = $Matches[1]; $n = @(Get-Tokens $full); if (-not $n.Count) { continue }
        $hit = 0.0
        foreach ($t in $q) {
            if ($n -contains $t) { $hit += 1 }
            elseif ($t.Length -ge 4 -and @($n | Where-Object { $_.Length -ge 4 -and ($_.StartsWith($t.Substring(0, 4)) -or $t.StartsWith($_)) }).Count) { $hit += 0.7 }
        }
        $score = $hit / $q.Count
        if ($score -lt 0.5) { continue }
        if ($full -match ' by ') { $score += 0.1; $title = @(Get-Tokens ($full -replace '^(.+) by .+$', '$1')); if (@($title | Where-Object { $q -notcontains $_ }).Count -eq 0) { $score += 0.15 } }
        foreach ($bad in 'karaoke', 'cover', 'remix', 'instrumental', 'slowed', 'tribute') { if ($n -contains $bad -and $q -notcontains $bad) { $score -= 0.3 } }
        $score -= $i * 0.001
        if ($score -gt $top) { $top = $score; $best = $i }
    }
    return $best
}

function Get-Spotify {
    foreach ($h in [CubeWin]::All()) { $p = Get-Process -Id ([CubeWin]::Pid($h)) -ErrorAction SilentlyContinue; if ($p -and $p.ProcessName -eq 'Spotify') { return $h } }
    return 0
}
$script:web = $false
$dot = [string][char]0x2022
function Test-Playing([string]$title) {
    if ($script:web) { return $title.Contains(" $dot ") }
    return $title -match '\S - \S' -or $title -eq 'Advertisement'
}
$browsers = 'chrome', 'msedge', 'firefox', 'brave', 'opera', 'vivaldi'
function Get-WebSpotify {
    foreach ($h in [CubeWin]::All()) {
        $p = Get-Process -Id ([CubeWin]::Pid($h)) -ErrorAction SilentlyContinue
        $t = [CubeWin]::Title($h)
        if ($p -and $browsers -contains $p.ProcessName -and ($t -match 'Spotify' -or $t.Contains(" $dot "))) { return $h }
    }
    return 0
}
# "Song * Artist - Google Chrome" becomes "Artist - Song", the same order the Spotify app uses
function Get-SongName([string]$t) {
    if (-not $script:web -or -not $t) { return $t }
    $p = ($t -replace ' - [^-]*$', '') -split " $dot ", 2
    return "$($p[1]) - $($p[0])"
}
function Get-Buttons([long]$h) {
    $root = [Windows.Automation.AutomationElement]::FromHandle([IntPtr]$h)
    $is = New-Object Windows.Automation.PropertyCondition ([Windows.Automation.AutomationElement]::ControlTypeProperty, [Windows.Automation.ControlType]::Button)
    return @($root.FindAll([Windows.Automation.TreeScope]::Descendants, $is))
}
function Get-Tabs([long]$h) {
    $root = [Windows.Automation.AutomationElement]::FromHandle([IntPtr]$h)
    $is = New-Object Windows.Automation.PropertyCondition ([Windows.Automation.AutomationElement]::ControlTypeProperty, [Windows.Automation.ControlType]::TabItem)
    return @($root.FindAll([Windows.Automation.TreeScope]::Descendants, $is) | Where-Object { $_.Current.Name })
}
function Push-Button($b) { $b.GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke() }
function Wait-Song([long]$h, [string]$old, [string]$want, [int]$ms) {
    $end = (Get-Date).AddMilliseconds($ms); $q = @(Get-Tokens $want)
    while ((Get-Date) -lt $end) {
        Start-Sleep -Milliseconds 300
        $t = [CubeWin]::Title($h)
        if (-not (Test-Playing $t)) { continue }
        if ($t -ne $old) { return $t }
        $n = @(Get-Tokens $t); if ($q.Count -and @($q | Where-Object { $n -contains $_ }).Count / $q.Count -ge 0.5) { return $t }
    }
    return ''
}

# Is the cursor in a text box right now?
function Test-Typing { try { $t = [Windows.Automation.AutomationElement]::FocusedElement.Current.ControlType; return $t -eq [Windows.Automation.ControlType]::Edit -or $t -eq [Windows.Automation.ControlType]::ComboBox } catch { return $false } }
# Opens Spotify when it is closed. It counts as loaded once its page is full of buttons, not when its window appears.
function Open-Spotify {
    if (Get-Spotify) { return @{ ok = $true } }
    $exe = Join-Path $env:APPDATA 'Spotify\Spotify.exe'
    if (Get-Process Spotify -ErrorAction SilentlyContinue) { if (-not $script:poked) { $script:poked = $true; Start-Process 'spotify:' }; return @{ ok = $true; started = $true } }
    if (Test-Path -LiteralPath $exe) { Start-Process -FilePath $exe -ArgumentList '--force-renderer-accessibility' -WindowStyle Minimized }
    elseif (Test-Path -LiteralPath 'Registry::HKEY_CLASSES_ROOT\spotify') { Start-Process 'spotify:' }
    else { return @{ ok = $false; why = 'missing' } }
    return @{ ok = $true; started = $true }
}
function Get-SpotifyState { $h = Get-Spotify; if (-not $h) { return @{ ok = $true; n = 0; h = 0 } }; $n = 0; try { $n = @(Get-Buttons $h).Count } catch { }; return @{ ok = $true; n = $n; h = $h } }
function Start-Song($j) {
    $front = [CubeWin]::Front(); $steps = @(); $script:web = $false
    $h = Get-Spotify
    if (-not $h) {
        $exe = Join-Path $env:APPDATA 'Spotify\Spotify.exe'
        if (Test-Path -LiteralPath $exe) { Start-Process -FilePath $exe -ArgumentList '--force-renderer-accessibility' }
        elseif (Test-Path -LiteralPath 'Registry::HKEY_CLASSES_ROOT\spotify') { Start-Process 'spotify:' }
        elseif ($j.web) { $script:web = $true; Start-Process ([string]$j.web) }
        else { return @{ ok = $false; why = 'missing' } }
        for ($i = 0; $i -lt 50 -and -not $h; $i++) { Start-Sleep -Milliseconds 500; if ($script:web) { $h = Get-WebSpotify } else { $h = Get-Spotify } }
        if (-not $h) { return @{ ok = $false; why = 'slow' } }
        if ($script:web) { Start-Sleep -Seconds 3 } else { for ($i = 0; $i -lt 60 -and (Get-SpotifyState).n -lt 25; $i++) { Start-Sleep -Milliseconds 500 }; Start-Sleep -Seconds 1 }; if ($script:web) { $steps += 'browser' } else { $steps += 'started' }
    }
    [void][CubeWin]::Activate($h)
    $old = [CubeWin]::Title($h); $now = ''
    if (-not $j.q) {
        # "Play some music": carry on with whatever was last playing
        if (Test-Playing $old) { $now = $old }
        else {
            $b = @(Get-Buttons $h | Where-Object { $_.Current.Name -eq 'Play' }) | Select-Object -Last 1
            if ($b) { $steps += 'button'; Push-Button $b } else { $steps += 'key'; [CubeWin]::Keys(@(0xB3)) }
            $now = Wait-Song $h $old '' 5000
        }
    } else {
        if (-not $script:web -and -not $j.quick) { Start-Process ([string]$j.uri) }
        $wait = 4; if ($script:web) { $wait = 10 } elseif ($j.quick) { $wait = 0 }
        $end = (Get-Date).AddSeconds($wait); $pick = -1; $seen = 0
        while ((Get-Date) -lt $end -and $pick -lt 0) {
            Start-Sleep -Milliseconds 600
            try { $all = @(Get-Buttons $h); $names = [string[]]@($all | ForEach-Object { $_.Current.Name }); $seen = $all.Count; $pick = Select-Song $names $j.q } catch { $pick = -1 }
        }
        $steps += "buttons $seen"
        if ($pick -lt 0 -and $wait) { $steps += ('no match in: ' + ((@($names | Where-Object { $_ -like 'Play*' }) | Select-Object -First 5) -join ' / ')) }
        if ($pick -ge 0) {
            $steps += $names[$pick]
            if ($names[$pick] -like 'Pause *') { $now = $old }
            else { try { Push-Button $all[$pick]; $now = Wait-Song $h $old $j.q 6000 } catch { $steps += 'press failed' } }
        }
        for ($try = 1; $try -le 3 -and -not $now -and -not $script:web -and [CubeWin]::Activate($h); $try++) {
            # Second way: Spotify's own quick search, Ctrl+K. Only types while Spotify is really in front.
            $steps += "quick search $try"
            [CubeWin]::Keys(@(0x11, 0x4B)); Start-Sleep -Milliseconds 900
            for ($i = 0; $i -lt 6 -and -not (Test-Typing); $i++) { Start-Sleep -Milliseconds 250 }
            if ([CubeWin]::Front() -eq $h) {
                [Windows.Forms.SendKeys]::SendWait(([string]$j.q -replace '([+^%~(){}\[\]])', '{$1}')); Start-Sleep -Milliseconds (1500 + 1000 * $try)
                if ([CubeWin]::Front() -eq $h) { [Windows.Forms.SendKeys]::SendWait('{ENTER}'); $now = Wait-Song $h $old $j.q 6000 }
            }
            if (-not $now -and [CubeWin]::Front() -eq $h) { [CubeWin]::Keys(@(0x1B)); Start-Sleep -Milliseconds 500 }
        }
    }
    if ($now -and $front -and $front -ne $h) { [void][CubeWin]::Activate($front) }
    return @{ ok = [bool]$now; now = (Get-SongName $now); web = $script:web; why = 'silent'; steps = ($steps -join ', ') }
}

# Everything in a window that can be clicked, with its name and place
$clickable = 'Button', 'Hyperlink', 'MenuItem', 'ListItem', 'TabItem', 'CheckBox', 'RadioButton', 'ComboBox', 'Edit', 'TreeItem', 'SplitButton', 'DataItem'
function Get-Targets([long]$h) {
    $area = [CubeWin]::Area($h)
    $ae = [Windows.Automation.AutomationElement]
    $kinds = [Windows.Automation.Condition[]]@($clickable | ForEach-Object { New-Object Windows.Automation.PropertyCondition ($ae::ControlTypeProperty, [Windows.Automation.ControlType]::$_) })
    $cond = [Windows.Automation.AndCondition]::new([Windows.Automation.Condition[]]@([Windows.Automation.OrCondition]::new($kinds), (New-Object Windows.Automation.PropertyCondition ($ae::IsOffscreenProperty, $false)), (New-Object Windows.Automation.PropertyCondition ($ae::IsEnabledProperty, $true))))
    $cache = New-Object Windows.Automation.CacheRequest
    foreach ($p in $ae::NameProperty, $ae::BoundingRectangleProperty, $ae::ControlTypeProperty, $ae::IsPasswordProperty) { $cache.Add($p) }
    $token = $cache.Activate(); $list = @(); $seen = @{}
    try {
        $all = $ae::FromHandle([IntPtr]$h).FindAll([Windows.Automation.TreeScope]::Descendants, $cond)
        foreach ($e in $all) {
            $r = $e.Cached.BoundingRectangle
            if ($r.IsEmpty -or $r.Width -lt 6 -or $r.Height -lt 6) { continue }
            $x = [int]($r.X + $r.Width / 2); $y = [int]($r.Y + $r.Height / 2)
            if ($x -lt $area[0] -or $x -gt $area[2] -or $y -lt $area[1] -or $y -gt $area[3]) { continue }
            $spot = "$([int]($x / 8)),$([int]($y / 8))"
            if ($seen[$spot]) { continue }
            $seen[$spot] = $true
            $n = ([string]$e.Cached.Name -replace '\s+', ' ').Trim(); if ($n.Length -gt 90) { $n = $n.Substring(0, 90) }
            $list += @{ n = $n; x = $x; y = $y; l = [int]$r.X; t = [int]$r.Y; k = ($e.Cached.ControlType.ProgrammaticName -replace 'ControlType.', '') }
            if ($list.Count -ge 220) { break }
        }
    } finally { $token.Dispose() }
    return , $list
}
function Save-Screen([string]$path, $area) {
    Add-Type -AssemblyName System.Drawing
    if ($area) { $r = [Drawing.Rectangle]::new($area[0], $area[1], ($area[2] - $area[0]), ($area[3] - $area[1])) } else { $r = [Windows.Forms.SystemInformation]::VirtualScreen }
    $b = [Drawing.Bitmap]::new($r.Width, $r.Height)
    $g = [Drawing.Graphics]::FromImage($b)
    try { $g.CopyFromScreen($r.Location, [Drawing.Point]::Empty, $r.Size); $b.Save($path, [Drawing.Imaging.ImageFormat]::Png) } finally { $g.Dispose(); $b.Dispose() }
}
# Windows' own text reader. It works offline.
function Read-Picture([string]$path) {
    Start-Async
    $null = [Windows.Graphics.Imaging.SoftwareBitmap, Windows.Foundation, ContentType = WindowsRuntime]
    $null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
    $null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
    $null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics, ContentType = WindowsRuntime]
    $null = [Windows.Storage.Streams.RandomAccessStream, Windows.Storage.Streams, ContentType = WindowsRuntime]
    $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
    if (-not $engine) { throw 'no text reader' }
    $file = Wait-Async ([Windows.Storage.StorageFile]::GetFileFromPathAsync($path)) ([Windows.Storage.StorageFile])
    $stream = Wait-Async ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
    try {
        $decoder = Wait-Async ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
        $picture = Wait-Async ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
        return Wait-Async ($engine.RecognizeAsync($picture)) ([Windows.Media.Ocr.OcrResult])
    } finally { $stream.Dispose() }
}

# Windows itself knows what is playing, in Spotify, a browser or any other player, and can pause it for certain
$script:media = $null
$script:paused = ''
function Wait-Async($op, $type) {
    $task = $script:asTask.MakeGenericMethod($type).Invoke($null, @($op))
    if ($task.Wait(4000)) { return $task.Result }
    return $null
}
function Start-Async {
    if ($script:asTask) { return }
    Add-Type -AssemblyName System.Runtime.WindowsRuntime
    $script:asTask = @([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
}
function Get-Players {
    if ($null -eq $script:media) {
        Start-Async
        $script:mtype = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
        $script:ptype = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType = WindowsRuntime]
        $script:media = Wait-Async ($script:mtype::RequestAsync()) $script:mtype
    }
    return @($script:media.GetSessions())
}
function Get-Media {
    $all = @(Get-Players); $s = $all | Where-Object { [string]$_.GetPlaybackInfo().PlaybackStatus -eq 'Playing' } | Select-Object -First 1
    $on = [bool]$s
    if (-not $s) { $s = $all | Where-Object { $_.SourceAppUserModelId -eq $script:paused } | Select-Object -First 1 }
    if (-not $s) { $s = $script:media.GetCurrentSession() }
    if (-not $s) { return @{ ok = $true; playing = $false; title = ''; artist = '' } }
    $p = $null; try { $p = Wait-Async ($s.TryGetMediaPropertiesAsync()) $script:ptype } catch { }
    return @{ ok = $true; playing = $on; title = [string]$p.Title; artist = [string]$p.Artist; app = [string]$s.SourceAppUserModelId }
}
function Set-Media([string]$what) {
    $all = @(Get-Players); $live = @($all | Where-Object { [string]$_.GetPlaybackInfo().PlaybackStatus -eq 'Playing' }); $did = $false
    if ($what -eq 'pause') { foreach ($s in $live) { $script:paused = $s.SourceAppUserModelId; if (Wait-Async ($s.TryPauseAsync()) ([bool])) { $did = $true } }; return @{ ok = $did; none = ($live.Count -eq 0) } }
    $s = $live | Select-Object -First 1
    if (-not $s) { $s = $all | Where-Object { $_.SourceAppUserModelId -eq $script:paused } | Select-Object -First 1 }
    if (-not $s) { $s = $script:media.GetCurrentSession() }
    if (-not $s) { return @{ ok = $false; none = $true } }
    if ($what -eq 'play') { if ($live.Count) { return @{ ok = $true } }; $did = Wait-Async ($s.TryPlayAsync()) ([bool]) }
    if ($what -eq 'next') { $did = Wait-Async ($s.TrySkipNextAsync()) ([bool]) }
    if ($what -eq 'prev') { $did = Wait-Async ($s.TrySkipPreviousAsync()) ([bool]) }
    return @{ ok = [bool]$did }
}

function Get-SpotPlayer { return @(Get-Players) | Where-Object { $_.SourceAppUserModelId -like '*spotify*' } | Select-Object -First 1 }
function Get-SpotTitle($s) { if (-not $s) { return '' }; try { $p = Wait-Async ($s.TryGetMediaPropertiesAsync()) $script:ptype; return ([string]$p.Title + ' ' + [string]$p.Artist).Trim() } catch { return '' } }
function Test-Same([string]$title, $q) { $n = @(Get-Tokens $title); return [bool]($title -and $q.Count -and @($q | Where-Object { $n -contains $_ }).Count / $q.Count -ge 0.6) }
function Test-Live($s) { return [bool]($s -and [string]$s.GetPlaybackInfo().PlaybackStatus -eq 'Playing') }
# Finds the entrance song silently and leaves it paused at its first note
function Set-Cue($j) {
    if (@(Get-Players | Where-Object { Test-Live $_ }).Count) { return @{ ok = $false; why = 'busy' } }
    $script:cue = ''; $steps = @(); [CubeEar]::Hush('spotify', $true)
    try {
        $q = @(Get-Tokens $j.q); $have = $false
        $s = Get-SpotPlayer
        if (Test-Same (Get-SpotTitle $s) $q) { $have = $true; $steps += 'already there' }
        elseif (-not $s) {
            # Just opened: its play button carries on with the last song, which is often the right one
            $h = Get-Spotify; $b = @(Get-Buttons $h | Where-Object { $_.Current.Name -eq 'Play' }) | Select-Object -Last 1
            if ($b) { try { $was = [CubeWin]::Title($h); Push-Button $b; $t = Wait-Song $h $was '' 3000; $have = Test-Same $t $q; $steps += "last song: $t" } catch { } }
        }
        if (-not $have) {
            $j | Add-Member -NotePropertyName quick -NotePropertyValue $true -Force; $a = Start-Song $j; $steps += $a.steps; if (-not $a.ok) { return @{ ok = $false; why = $a.why; steps = ($steps -join ', ') } }
            if (-not (Test-Same $a.now $q)) { $steps += ('it found: ' + $a.now) }
        }
        $quiet = 0
        for ($i = 0; $i -lt 30 -and $quiet -lt 3; $i++) { $s = Get-SpotPlayer; if (Test-Live $s) { $quiet = 0; [void](Wait-Async ($s.TryPauseAsync()) ([bool])) } elseif ($s) { $quiet++ }; Start-Sleep -Milliseconds 120 }
        if ($quiet -lt 3) { return @{ ok = $false; why = 'did not pause'; steps = ($steps -join ', ') } }
        $moved = $false; try { $moved = Wait-Async ($s.TryChangePlaybackPositionAsync([long]0)) ([bool]) } catch { }
        Start-Sleep -Milliseconds 250; $at = -1; try { $at = [int]$s.GetTimelineProperties().Position.TotalMilliseconds } catch { }
        $script:cue = Get-SpotTitle $s
        return @{ ok = $true; now = $script:cue; moved = [bool]$moved; at = $at; steps = ($steps -join ', ') }
    } finally { [CubeEar]::Hush('spotify', $false); [void][CubeEar]::App('spotify', [double]$j.to) }
}
function Start-Cue($j) {
    $s = Get-SpotPlayer; if (-not $s -or -not $script:cue) { return @{ ok = $false; why = 'no cue' } }
    if ((Get-SpotTitle $s) -ne $script:cue) { return @{ ok = $false; why = 'changed' } }
    [void][CubeEar]::App('spotify', [double]$j.to); [CubeEar]::Beat('spotify', 16000); $script:paused = $s.SourceAppUserModelId
    return @{ ok = [bool](Wait-Async ($s.TryPlayAsync()) ([bool])); why = 'did not play' }
}

function Invoke-Hand($j) {
    switch ($j.cmd) {
        'apps' { return @{ ok = $true; apps = @(Get-StartApps | ForEach-Object { @{ n = $_.Name; id = $_.AppID } }) } }
        'wins' {
            $list = @(foreach ($h in [CubeWin]::All()) {
                $p = Get-Process -Id ([CubeWin]::Pid($h)) -ErrorAction SilentlyContinue
                $d = ''; try { $d = [string]$p.MainModule.FileVersionInfo.FileDescription } catch { }
                @{ h = $h; proc = [string]$p.ProcessName; desc = $d; t = [CubeWin]::Title($h) }
            })
            return @{ ok = $true; wins = $list }
        }
        'launch' {
            $had = [CubeWin]::All()
            Start-Process ([string]$j.target)
            Send-Answer $j.id @{ ok = $true }
            # Windows often opens things behind the current window, so bring the new one forward
            for ($i = 0; $i -lt 16; $i++) {
                Start-Sleep -Milliseconds 400
                $new = @([CubeWin]::All() | Where-Object { $had -notcontains $_ }) | Select-Object -First 1
                if ($new) { Start-Sleep -Milliseconds 300; [void][CubeWin]::Activate($new); break }
            }
            return $null
        }
        'close' {
            foreach ($h in $j.h) { [CubeWin]::Close($h) }
            $left = @($j.h)
            for ($i = 0; $i -lt 10 -and $left.Count; $i++) { Start-Sleep -Milliseconds 300; $left = @($left | Where-Object { [CubeWin]::Alive($_) }) }
            if ($left.Count) { [void][CubeWin]::Activate($left[0]) }
            return @{ ok = $true; left = $left.Count }
        }
        'tab'   { if ([CubeWin]::Activate($j.h)) { [CubeWin]::Keys(@(0x11, 0x57)); return @{ ok = $true; left = 0 } } return @{ ok = $false } }
        'focus' { return @{ ok = [CubeWin]::Activate($j.h) } }
        'min'   { foreach ($h in $j.h) { [CubeWin]::Show($h, 6) }; return @{ ok = $true } }
        'max'   { [void][CubeWin]::Activate($j.h); [CubeWin]::Show($j.h, 3); return @{ ok = $true } }
        'keys'  { for ($i = 0; $i -lt [Math]::Max(1, [int]$j.n); $i++) { [CubeWin]::Keys([byte[]]@($j.k)) }; return @{ ok = $true } }
        'targets' {
            $all = Get-Targets $j.h
            if ($j.show) {
                $k = [CubeWin]::Scale($j.h); $i = 0
                $shown = [CubeMarks]::Put([int[]]@($all | ForEach-Object { $_.l }), [int[]]@($all | ForEach-Object { $_.t }), [string[]]@($all | ForEach-Object { $i++; "$i" }), [single]$k)
            }
            return @{ ok = $true; list = @($all); shown = [bool]$shown }
        }
        'unmark' { [CubeMarks]::Drop(); return @{ ok = $true } }
        'point' {
            # x and y are places on the screen, dx and dy are steps from where the cursor is
            [CubeMarks]::Drop()
            $c = [CubeWin]::Cursor(); $s = [Windows.Forms.SystemInformation]::VirtualScreen
            if ($null -ne $j.x) { $x = [int]$j.x; $y = [int]$j.y } else { $k = [CubeWin]::Scale([CubeWin]::Front()); $x = $c[0] + [int]($j.dx * $k); $y = $c[1] + [int]($j.dy * $k) }
            $x = [Math]::Max($s.Left, [Math]::Min($s.Right - 1, $x)); $y = [Math]::Max($s.Top, [Math]::Min($s.Bottom - 1, $y))
            [CubeWin]::Glide($x, $y)
            if ($j.press) { Start-Sleep -Milliseconds 60; [CubeWin]::Mouse([string]$j.press) }
            return @{ ok = $true; x = $x; y = $y }
        }
        'under' {
            $c = [CubeWin]::Cursor(); $n = ''
            try { $n = [string][Windows.Automation.AutomationElement]::FromPoint(([Windows.Point]::new($c[0], $c[1]))).Current.Name } catch { }
            return @{ ok = $true; name = $n }
        }
        'mouse' { [CubeMarks]::Drop(); [CubeWin]::Mouse([string]$j.press); return @{ ok = $true } }
        'area'  { $a = [CubeWin]::Area($j.h); return @{ ok = $true; l = $a[0]; t = $a[1]; w = $a[2] - $a[0]; b = $a[3] - $a[1] } }
        'wheel' { [CubeWin]::Wheel([int]$j.d); return @{ ok = $true } }
        'shot' {
            $dir = Join-Path ([Environment]::GetFolderPath('MyPictures')) 'Screenshots'
            [void][IO.Directory]::CreateDirectory($dir)
            $path = Join-Path $dir ('CUBE ' + (Get-Date).ToString('yyyy-MM-dd HH.mm.ss') + '.png')
            if ($j.h) { Save-Screen $path ([CubeWin]::Area($j.h)) } else { Save-Screen $path $null }
            return @{ ok = $true; path = $path }
        }
        'read' {
            $path = Join-Path $env:TEMP 'cube-look.png'
            $area = [CubeWin]::Area($j.h); Save-Screen $path $area
            try { $r = Read-Picture $path } finally { [IO.File]::Delete($path) }
            $words = @(); if ($j.words) { $words = @(foreach ($l in $r.Lines) { foreach ($w in $l.Words) { @{ n = $w.Text; l = [int]($area[0] + $w.BoundingRect.X); t = [int]($area[1] + $w.BoundingRect.Y); x = [int]($area[0] + $w.BoundingRect.X + $w.BoundingRect.Width / 2); y = [int]($area[1] + $w.BoundingRect.Y + $w.BoundingRect.Height / 2) } } }) }
            return @{ ok = $true; text = (@($r.Lines | ForEach-Object { $_.Text }) -join "`n"); words = $words }
        }
        'light' {
            $now = [int](Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightness).CurrentBrightness
            if ($j.to -ge 0) { $to = [int]$j.to } else { $to = $now + [int]$j.by }
            $to = [Math]::Max(5, [Math]::Min(100, $to))
            [void](Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightnessMethods | Invoke-CimMethod -MethodName WmiSetBrightness -Arguments @{ Timeout = [uint32]1; Brightness = [byte]$to })
            return @{ ok = $true; at = $to }
        }
        'power' {
            $cmd = Join-Path $env:SystemRoot 'System32\shutdown.exe'
            switch ([string]$j.what) {
                'off'     { & $cmd /s /t 20 }
                'restart' { & $cmd /r /t 20 }
                'cancel'  { & $cmd /a }
                'sleep'   { [void][Windows.Forms.Application]::SetSuspendState([Windows.Forms.PowerState]::Suspend, $false, $false) }
                default   { return @{ ok = $false } }
            }
            return @{ ok = $true }
        }
        'videos' { $dir = Join-Path ([Environment]::GetFolderPath('MyVideos')) 'CUBE'; [void][IO.Directory]::CreateDirectory($dir); return @{ ok = $true; dir = $dir; free = (New-Object IO.DriveInfo ([IO.Path]::GetPathRoot($dir))).AvailableFreeSpace } }
        'corner' { return @{ ok = $true; size = [CubeWin]::Corner($j.h, [int]$j.w, [int]$j.t, [bool]$j.left) } }
        'float' {
            $why = [CubeFloat]::Fly([int]$j.port, [string]$j.origin, [int]$j.side, [bool]$j.left)
            if ($why) { return @{ ok = $false; why = $why } }
            [CubeWin]::Aside($j.h)
            return @{ ok = $true }
        }
        'floatto' { [CubeFloat]::Go([double]$j.fx, [double]$j.fy, [int]$j.dx, [int]$j.dy); return @{ ok = $true } }
        'mark' { return @{ ok = [CubeMarks]::Put([int[]]@($j.l), [int[]]@($j.t), [string[]]@($j.n), [single][CubeWin]::Scale($j.h)) } }
        'paste' {
            if (-not [CubeWin]::Activate($j.h)) { return @{ ok = $false; why = 'focus' } }
            $old = $null; try { if ([Windows.Forms.Clipboard]::ContainsText()) { $old = [Windows.Forms.Clipboard]::GetText() } } catch { }
            [Windows.Forms.Clipboard]::SetText([string]$j.text)
            if ($j.undo) { [CubeWin]::Keys(@(0x11, 0x5A)); Start-Sleep -Milliseconds 250 }
            [CubeWin]::Keys(@(0x11, 0x56)); Start-Sleep -Milliseconds 600
            if ($old) { try { [Windows.Forms.Clipboard]::SetText($old) } catch { } }
            return @{ ok = $true }
        }
        'putcode' {
            # Clicks into the editor, replaces the text there, then copies it back to be sure the code really arrived
            $want = [string]$j.text -replace '\s', ''; $ok = $false
            for ($try = 0; $try -lt 3 -and -not $ok; $try++) {
                if (-not [CubeWin]::Activate($j.h)) { return @{ ok = $false; why = 'focus' } }
                Start-Sleep -Milliseconds 250
                if ($j.click) { $a = [CubeWin]::Area($j.h); [CubeWin]::Glide([int]($a[0] + ($a[2] - $a[0]) * 0.6), [int]($a[1] + ($a[3] - $a[1]) * 0.45)); [CubeWin]::Mouse('left'); Start-Sleep -Milliseconds 250 }
                if ([CubeWin]::Front() -ne $j.h) { Start-Sleep -Milliseconds 500; continue }
                [Windows.Forms.Clipboard]::SetText([string]$j.text)
                [CubeWin]::Keys(@(0x11, 0x41)); Start-Sleep -Milliseconds 150
                [CubeWin]::Keys(@(0x11, 0x56)); Start-Sleep -Milliseconds 700
                [Windows.Forms.Clipboard]::SetText('-')
                [CubeWin]::Keys(@(0x11, 0x41)); Start-Sleep -Milliseconds 150
                [CubeWin]::Keys(@(0x11, 0x43)); Start-Sleep -Milliseconds 400
                $got = ''; try { $got = [Windows.Forms.Clipboard]::GetText() -replace '\s', '' } catch { }
                $ok = $got.Length -gt 0 -and $got.StartsWith($want.Substring(0, [Math]::Min(400, $want.Length))) -and [Math]::Abs($got.Length - $want.Length) -lt 40
                if (-not $ok) { Start-Sleep -Milliseconds 1500 }
            }
            [Windows.Forms.Clipboard]::SetText([string]$j.text)
            if ($ok) { [CubeWin]::Keys(@(0x11, 0x24)) }
            return @{ ok = $ok; why = 'editor' }
        }
        'grab' {
            if (-not [CubeWin]::Activate($j.h)) { return @{ ok = $false; why = 'focus' } }
            $old = $null; try { if ([Windows.Forms.Clipboard]::ContainsText()) { $old = [Windows.Forms.Clipboard]::GetText() } } catch { }
            Start-Sleep -Milliseconds 200
            if ($j.click) { $a = [CubeWin]::Area($j.h); [CubeWin]::Glide([int]($a[0] + ($a[2] - $a[0]) * 0.6), [int]($a[1] + ($a[3] - $a[1]) * 0.45)); [CubeWin]::Mouse('left'); Start-Sleep -Milliseconds 250 }
            [Windows.Forms.Clipboard]::SetText('-')
            [CubeWin]::Keys(@(0x11, 0x41)); Start-Sleep -Milliseconds 150
            [CubeWin]::Keys(@(0x11, 0x43)); Start-Sleep -Milliseconds 450
            $got = ''; try { $got = [Windows.Forms.Clipboard]::GetText() } catch { }
            [CubeWin]::Keys(@(0x27))
            if ($old) { try { [Windows.Forms.Clipboard]::SetText($old) } catch { } }
            return @{ ok = ($got.Length -gt 1); text = $got }
        }
        'volume' {
            $to = -1000; $by = -1000; $mu = -1
            if ($null -ne $j.to) { $to = [double]$j.to }; if ($null -ne $j.by) { $by = [double]$j.by }; if ($null -ne $j.mute) { $mu = [int]$j.mute }
            $v = [CubeEar]::Volume($to, $by, $mu); return @{ ok = ($v -ge 0); at = $v; muted = [CubeEar]::Quiet }
        }
        'tape'   { $ok = [CubeEar]::TapeOn([string]$j.path); return @{ ok = $ok; at = [CubeEar]::TapeAt; why = [CubeEar]::TapeWhy } }
        'untape' { $ok = [CubeEar]::TapeOff(); return @{ ok = $ok; top = [CubeEar]::TapeTop; why = [CubeEar]::TapeWhy } }
        'applevel' { return @{ ok = $true; n = [CubeEar]::App([string]$j.app, [double]$j.to) } }
        'duck'  { return @{ ok = $true; n = [CubeEar]::Duck([bool]$j.on) } }
        'above' { return @{ ok = [CubeWin]::Above($j.h, [bool]$j.on) } }
        'meter' { [CubeEar]::Set([bool]$j.on); return @{ ok = $true } }
        'full'  { [CubeFloat]::Land(); return @{ ok = [CubeWin]::Full($j.h) } }
        'media' { return Get-Media }
        'player' { return Set-Media ([string]$j.what) }
        'openwith' {
            $exe = $null
            foreach ($p in $j.paths) { $x = [Environment]::ExpandEnvironmentVariables([string]$p); if (Test-Path -LiteralPath $x) { $exe = $x; break } }
            if ($exe) { Start-Process -FilePath $exe -ArgumentList ('"' + $j.file + '"') } else { Start-Process -FilePath ([string]$j.file) }
            return @{ ok = $true; exe = [string]$exe }
        }
        'lock'  { return @{ ok = [CubeWin]::LockWorkStation() } }
        'song'  { return Start-Song $j }
        'spotopen' { return Open-Spotify }
        'spotstate' { return Get-SpotifyState }
        'cue'   { return Set-Cue $j }
        'go'    { return Start-Cue $j }
        'now'   { $h = Get-Spotify; $script:web = -not $h; if (-not $h) { $h = Get-WebSpotify }; $t = ''; if ($h) { $t = [CubeWin]::Title($h) }; return @{ ok = (Test-Playing $t); now = (Get-SongName $t) } }
        'combo' {
            if (-not [CubeWin]::Activate($j.h)) { return @{ ok = $false; why = 'focus' } }
            for ($i = 0; $i -lt [Math]::Max(1, [int]$j.n); $i++) { [CubeWin]::Keys([byte[]]@($j.k)); Start-Sleep -Milliseconds 40 }
            return @{ ok = $true }
        }
        'type'  {
            if (-not [CubeWin]::Activate($j.h)) { return @{ ok = $false; why = 'focus' } }
            [Windows.Forms.SendKeys]::SendWait(([string]$j.text -replace '[\r\n]+', ' ' -replace '([+^%~(){}\[\]])', '{$1}'))
            return @{ ok = $true }
        }
        'tabs'  { return @{ ok = $true; tabs = @(foreach ($h in $j.h) { foreach ($t in (Get-Tabs $h)) { @{ h = $h; n = [string]$t.Current.Name } } }) } }
        'closetab' {
            $t = Get-Tabs $j.h | Where-Object { $_.Current.Name -eq $j.name } | Select-Object -First 1
            if (-not $t -or -not [CubeWin]::Activate($j.h)) { return @{ ok = $false; why = 'notopen' } }
            $t.GetCurrentPattern([Windows.Automation.SelectionItemPattern]::Pattern).Select(); Start-Sleep -Milliseconds 300
            [CubeWin]::Keys(@(0x11, 0x57))
            return @{ ok = $true; left = 0 }
        }
    }
    return @{ ok = $false; why = 'unknown' }
}
function Send-Answer($id, $a) { $a['id'] = $id; [Console]::Out.WriteLine((ConvertTo-Json $a -Compress -Depth 4)); [Console]::Out.Flush() }

if ($Load) { return }
$utf = New-Object Text.UTF8Encoding $false
try { [Console]::OutputEncoding = $utf } catch { }
Add-Type -IgnoreWarnings -TypeDefinition $code
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, WindowsBase, System.Windows.Forms, System.Drawing
Add-Type -IgnoreWarnings -TypeDefinition $marks -ReferencedAssemblies System.Windows.Forms, System.Drawing
[CubeWin]::RealPixels()
[CubeWin]::Hotkey()
Send-Answer 0 @{ ok = $true; ready = $true }
while ($null -ne ($line = [Console]::In.ReadLine())) {
    if (-not $line.Trim()) { continue }
    $id = -1
    try { $j = ConvertFrom-Json $line; $id = $j.id; $a = Invoke-Hand $j; if ($null -ne $a) { Send-Answer $id $a } }
    catch { Send-Answer $id @{ ok = $false; why = [string]$_.Exception.Message } }
}
