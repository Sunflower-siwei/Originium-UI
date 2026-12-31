using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;

// Shell grouping for the main Electron windows of one verified desktop child.
// No window titles, application text, process memory or registry settings.
internal sealed class WindowGroup {
    [StructLayout(LayoutKind.Sequential)]
    struct Key { public Guid fmt; public uint id; }
    [StructLayout(LayoutKind.Explicit, Size=24)]
    struct Pv {
        [FieldOffset(0)] public ushort type;
        [FieldOffset(8)] public IntPtr text;
    }
    [StructLayout(LayoutKind.Sequential)] struct Rect { public int l,t,r,b; }
    [ComImport,Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IPropertyStore {
        [PreserveSig] int GetCount(out uint count);
        [PreserveSig] int GetAt(uint index,out Key key);
        [PreserveSig] int GetValue(ref Key key,out Pv value);
        [PreserveSig] int SetValue(ref Key key,ref Pv value);
        [PreserveSig] int Commit();
    }
    [DllImport("shell32.dll",ExactSpelling=true)] static extern int SHGetPropertyStoreForWindow(IntPtr hwnd,ref Guid riid,[MarshalAs(UnmanagedType.Interface)]out IPropertyStore props);
    [DllImport("ole32.dll")] static extern int PropVariantClear(ref Pv p);
    delegate bool WindowProc(IntPtr wnd,IntPtr unused);
    [DllImport("user32.dll")] static extern bool EnumWindows(WindowProc f,IntPtr unused);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr w,out uint pid);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr w,StringBuilder cls,int len);
    [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr w,uint flag);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr w,out Rect rect);
    [DllImport("user32.dll",EntryPoint="GetWindowLongW")] static extern int GetWindowLong(IntPtr w,int index);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr w);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr w);
    static Key key=new Key{fmt=new Guid("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3"),id=5};
    readonly int pid;
    readonly string target;
    readonly Dictionary<IntPtr,string> original=new Dictionary<IntPtr,string>();
    public int Owned {get{return original.Count;}}
    public int Seen {get;private set;}
    public int Visible {get;private set;}
    public int Matched {get;private set;}
    public int VisibleMatched {get;private set;}
    public int LastError {get;private set;}
    public string Prior {get;private set;}
    public WindowGroup(int pid,string id){this.pid=pid;target=id;}
    bool Mine(IntPtr h) {
        uint v;
        return GetWindowThreadProcessId(h,out v)!=0 && v==pid;
    }
    bool Candidate(IntPtr h) {
        if(!Mine(h)||GetWindow(h,4)!=IntPtr.Zero||(GetWindowLong(h,-20)&0x80)!=0)return false;
        var cls=new StringBuilder(96);
        GetClassName(h,cls,cls.Capacity);
        if(cls.ToString()!="Chrome_WidgetWin_1")return false;
        Rect r;
        return IsIconic(h)||(GetWindowRect(h,out r) && r.r-r.l>=280 && r.b-r.t>=190);
    }
    static string Read(IPropertyStore s) {
        Pv p;
        int hr=s.GetValue(ref key,out p);
        if(hr<0)Marshal.ThrowExceptionForHR(hr);
        try {
            if(p.type==0)return null;
            if(p.type!=31)throw new InvalidOperationException("Unexpected shell ID type");
            return Marshal.PtrToStringUni(p.text);
        }finally{PropVariantClear(ref p);}
    }
    void Write(IntPtr h,IPropertyStore s,string id){
        if(!Mine(h))return;
        var p=new Pv();
        if(id!=null){p.type=31;p.text=Marshal.StringToCoTaskMemUni(id);}
        try {
            int hr=s.SetValue(ref key,ref p);
            if(hr<0)Marshal.ThrowExceptionForHR(hr);
            hr=s.Commit();
            if(hr<0 && Read(s)!=id)Marshal.ThrowExceptionForHR(hr);
        }finally{PropVariantClear(ref p);}
    }
    void Visit(IntPtr h, bool apply,bool restore,bool release=false){
        IPropertyStore s=null;
        try{
            if(!Mine(h))return;
            Guid guid=typeof(IPropertyStore).GUID;
            int hr=SHGetPropertyStoreForWindow(h,ref guid,out s);
            if(hr<0)Marshal.ThrowExceptionForHR(hr);
            var current=Read(s);
            if(restore) {
                string old;
                if(original.TryGetValue(h,out old)&&current==target)Write(h,s,old);
                return;
            }
            // Only ever clear this installation's generated shortcut identity.
            // A window with another explicit identity belongs to the app.
            if(release && current==target){Write(h,s,null);current=Read(s);}
            Seen++;
            bool visible=IsWindowVisible(h);
            if(visible)Visible++;
            if(current!=target){
                Prior=current??"empty";
                if(!apply||current!=null)return;
                original[h]=current;
                Write(h,s,target);
            }
            if(Read(s)==target){Matched++;if(visible)VisibleMatched++;}
        }catch(Exception e){LastError=e.HResult;}
        finally{if(s!=null)Marshal.FinalReleaseComObject(s);}
    }
    public void Scan(bool apply,bool release=false){
        Seen=Matched=Visible=VisibleMatched=0;LastError=0;
        var windows=new List<IntPtr>();
        EnumWindows((h,p)=>{if(Candidate(h))windows.Add(h);return true;},IntPtr.Zero);
        foreach(var h in windows)Visit(h,apply,false,release);
        foreach(var h in new List<IntPtr>(original.Keys))if(!Mine(h))original.Remove(h);
    }
    public void Reset(){
        foreach(var h in new List<IntPtr>(original.Keys))Visit(h,false,true);
        original.Clear();
    }
}
