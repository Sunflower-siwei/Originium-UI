using System;
using System.IO;
using System.Text;
using System.Threading;
using System.Diagnostics;
using System.Reflection;
using System.Management;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using System.Security.Cryptography;
using System.Linq;
using System.Collections.Generic;
using System.Text.RegularExpressions;

[assembly: AssemblyTitle("Originium UI")]
[assembly: AssemblyProduct("Originium UI")]
[assembly: AssemblyFileVersion("0.4.5.4")]
internal static class Originium {
 const string Product="Originium UI", MainName="Originium.exe";
 const string Family="OpenAI.Codex_2p2nqsd0c76g0";
 const string Build="OpenAI.Codex_26.1218.14179.0_x64__2p2nqsd0c76g0";
 const string NodeSHA="B29E0C4F4F9EBCD1AABC5824A0AC8993B407733C3531D6F486BCC0F39051C484";
 const string NodePackage="OpenAI.CodexPrimaryRuntime.v26-1130-87-0_26.1130.87.0_x64__3k8sg7r9htsxt";
 const string Aumid="shell:AppsFolder\\"+Family+"!App";
 static string Here=Assembly.GetExecutingAssembly().Location;
 static string Base=Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
 static string Desktop=Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
 static string Menu=Environment.GetFolderPath(Environment.SpecialFolder.Programs);
 static string ProgramFiles=Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
 static string Windows=Environment.GetFolderPath(Environment.SpecialFolder.Windows);
 static string Root,State,Launcher,MenuDir,DeskLink,AppLink,UndoLink,Manifest,StopFile;
 static string AppDir=Path.Combine(ProgramFiles,"WindowsApps",Build,"app");
 static string Node=Path.Combine(ProgramFiles,"WindowsApps",NodePackage,@"dependencies\node\bin\node.exe");
 static string Exe=Path.Combine(AppDir,"ChatGPT.exe");
 static string Alias=Path.Combine(Base,@"Microsoft\WindowsApps\chatgpt-desktop.exe");
 static string[] KnownDirs={"assets","desktop","local-art","src","state"};
 static bool silent=false;
#if QA
 static string Scenario="";
#endif
 static void Setup(){
#if QA
   var q=QaPaths.Home;
   Base=Path.Combine(q,"Local");Desktop=Path.Combine(q,"Desktop");Menu=Path.Combine(q,"StartMenu");
   foreach(var d in new[]{Base,Desktop,Menu})Directory.CreateDirectory(d);
#endif
   Root=Path.Combine(Base,"OriginiumUI"); State=Path.Combine(Root,"state");Launcher=Path.Combine(Root,MainName);
   Manifest=Path.Combine(Root,"install.id");StopFile=Path.Combine(Root,"restore.flag");
   MenuDir=Path.Combine(Menu,Product);
   DeskLink=Path.Combine(Desktop,"ChatGPT (Originium).lnk");
   AppLink=Path.Combine(MenuDir,"ChatGPT (Originium).lnk");
   UndoLink=Path.Combine(MenuDir,"还原 ChatGPT 原版.lnk");
 }
 static void Info(string text){if(!silent)MessageBox.Show(text,Product,MessageBoxButtons.OK,MessageBoxIcon.Information);}
 static bool Same(string a,string b){return string.Equals(Path.GetFullPath(a),Path.GetFullPath(b),StringComparison.OrdinalIgnoreCase);}
 static void Check(bool value,string message){if(!value)throw new InvalidOperationException(message);}
 static void Plain(string p,bool dir){
   var attr=File.GetAttributes(p);
   Check((attr & FileAttributes.ReparsePoint)==0 && ((attr&FileAttributes.Directory)!=0)==dir,"发现重定向路径或不匹配的文件，操作已停止。");
 }
 static string Hash(Stream data){
   using(var h=SHA256.Create())return BitConverter.ToString(h.ComputeHash(data)).Replace("-","");
 }
 static string HashPath(string p){Plain(p,false);using(var s=File.OpenRead(p))return Hash(s);}
 static string Key(){
   Plain(Root,true);Plain(Manifest,false);Check(new FileInfo(Manifest).Length<64,"安装标记无效。");
   var s=File.ReadAllText(Manifest).Trim();
   Check(Regex.IsMatch(s,"^[0-9a-f]{32}$"),"无法核对安装标记。");return s;
 }
 static void Note(string message){
   try{if(!File.Exists(StopFile)&&Key().Length==32){
     Plain(State,true);var f=Path.Combine(State,"launcher.txt");
     if(File.Exists(f)){Plain(f,false);File.Delete(f);}
     using(var s=new FileStream(f,FileMode.CreateNew,FileAccess.Write)){
       var b=Encoding.ASCII.GetBytes(message+"\r\n");s.Write(b,0,b.Length);
     }
   }}catch{}
 }
 static IEnumerable<string> Entries(){
   foreach(var item in Assembly.GetExecutingAssembly().GetManifestResourceNames()){
     if(!item.StartsWith("content/",StringComparison.Ordinal))continue;
     Check(Regex.IsMatch(item,@"^content/(src|desktop|assets|local-art)/[a-zA-Z0-9_.-]+$"),"无效的资源名。");
     yield return item;
   }
 }
 static string Target(string name){return Path.Combine(Root,name.Substring(8).Replace('/','\\'));}
 static Stream Embedded(string name){return Assembly.GetExecutingAssembly().GetManifestResourceStream(name);}
 static bool Valid(string name){
   using(var s=Embedded(name))return Hash(s)==HashPath(Target(name));
 }
 static bool LayerOK(){
   try{
     if(!Same(Here,Launcher)||File.Exists(StopFile)||Key().Length!=32)return false;
     foreach(var dir in KnownDirs)Plain(Path.Combine(Root,dir),true);
     return Entries().Count()>18&&Entries().All(Valid);
   }catch{return false;}
 }
 static bool Link(string location, string target, string args, string key, bool create, bool delete){
   if(!create&&!File.Exists(location))return false;
   if(create)Check(!File.Exists(location)&&!Directory.Exists(location),"快捷方式已存在，保留原文件。");
   else Plain(location,false);
   dynamic ws=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
   dynamic lnk=ws.CreateShortcut(location);bool ours=false;
   try{
     if(create){
       lnk.TargetPath=target;lnk.Arguments=args;lnk.WorkingDirectory=Path.GetDirectoryName(target);
       lnk.Description=Product+" / "+key;
       lnk.IconLocation=args=="--launch"?Launcher+",0":Path.Combine(Environment.SystemDirectory,"shell32.dll")+",238";
       lnk.Save();
     }
     ours=lnk.Description==Product+" / "+key&&lnk.Arguments==args&&
       (args=="--restore"?Path.GetFileName((string)lnk.TargetPath).Equals(MainName,StringComparison.OrdinalIgnoreCase):Same(lnk.TargetPath,target));
   }finally{Marshal.FinalReleaseComObject(lnk);Marshal.FinalReleaseComObject(ws);}
   if(delete&&ours){
     // Ask the shell about our own verified link before removing its source.
     // Do not edit Explorer's pin databases or the Store package identity.
     ShortcutPins.RemoveTaskbarShortcut(location);
     File.Delete(location);
   }
   return ours;
 }
 static bool Links(string key,bool create,bool delete){
   bool ok=true;
   foreach(var p in new[]{DeskLink,AppLink,UndoLink}){
     bool undo=p==UndoLink;
     if(p!=DeskLink&&Directory.Exists(MenuDir))Plain(MenuDir,true);
     if(!Link(p,undo?Here:Launcher,undo?"--restore":"--launch",key,create,delete))ok=false;
   }return ok;
 }
 static bool ManagedPinRemains(string key){
   // The shell can report failure after successfully retiring a pin. Verify
   // only the links this install owns, including on a repeated restore.
   try{
     var folder=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
         @"Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar");
#if QA
     folder=Path.Combine(QaPaths.Home,"TaskBar");
#endif
     if(!Directory.Exists(folder))return false;
     Plain(folder,true);
     foreach(var source in new[]{AppLink,UndoLink,DeskLink}.Distinct(StringComparer.OrdinalIgnoreCase)){
       var p=Path.Combine(folder,Path.GetFileName(source));
       bool undo=source==UndoLink;
       if(!File.Exists(p)||!Link(p,undo?Here:Launcher,undo?"--restore":"--launch",key,false,false))continue;
       // Handle an already-removed source link without modifying any pin files.
       if(File.Exists(p))ShortcutPins.RemoveTaskbarShortcut(p);
       for(int trial=0;trial<12&&File.Exists(p);trial++)Thread.Sleep(125);
       if(File.Exists(p)&&Link(p,undo?Here:Launcher,undo?"--restore":"--launch",key,false,false))return true;
     }
     return false;
   }catch{return true;}
 }
 static void RmEmpty(string dir){
   if(!Directory.Exists(dir))return;Plain(dir,true);
   for(int i=0;i<12;i++){
     if(Directory.EnumerateFileSystemEntries(dir).Any())return;
     try{Directory.Delete(dir,false);return;}catch(IOException){if(i>=11)throw;Thread.Sleep(125);}
   }
 }
 static void DeleteFile(string p){if(File.Exists(p)){Plain(p,false);File.Delete(p);}}
 static int Restore(){
   if(!Directory.Exists(Root)||!File.Exists(Manifest)){Info("没有检测到已安装的增强层，官方应用保持原样。");return 0;}
   Check(!Same(Here,Launcher),"请使用独立的 Restore-Original.cmd 还原，以便删除启动器本身。");
   string key=Key();
   foreach(string s in KnownDirs){var d=Path.Combine(Root,s);if(Directory.Exists(d))Plain(d,true);}
   if(!File.Exists(StopFile))using(File.Create(StopFile)){}
   else Plain(StopFile,false);
   // The live layer checks this flag and retires before its files are removed.
   var status=Path.Combine(State,"status.txt");
   if(File.Exists(status)){Plain(status,false);Thread.Sleep(1800);}
   // Also covers upgrades made while an older controller was already running.
   // Only release a matching window property. No pin database is edited.
#if !QA
   try{foreach(int pid in Active())Group(pid,"--detach-group",true);}catch{}
#endif
   Links(key,false,true);
   bool pinWarning=ManagedPinRemains(key);
   bool residue=false;
   foreach(string name in Entries()){
     var p=Target(name);
     if(!File.Exists(p))continue;
     if(Valid(name))DeleteFile(p);else residue=true;
   }
   if(Directory.Exists(State)){
     foreach(string file in new[]{"status.txt","launcher.txt","preferences.json","status.txt.pending","preferences.json.pending","speed-check.json","speed-check.json.pending","speed-check.request","shell-id.txt"})
       DeleteFile(Path.Combine(State,file));
   }
   if(File.Exists(Launcher)){
     if(HashPath(Launcher)==HashPath(Here)){
       for(int attempt=0;attempt<20&&File.Exists(Launcher);attempt++){
         try{DeleteFile(Launcher);}catch(IOException){Thread.Sleep(200);}
       }
       Check(!File.Exists(Launcher),"请关闭增强版启动器，再点一次还原。");
     }else residue=true;
   }
   foreach(string d in KnownDirs)RmEmpty(Path.Combine(Root,d));
   DeleteFile(Manifest);DeleteFile(StopFile);
   RmEmpty(MenuDir);RmEmpty(Root);
   Info("已移除增强层和它的快捷方式。请从原来的 ChatGPT 图标启动。若应用正在运行，请在方便时完全退出并重新打开，让动画偏好也恢复系统值。"+(residue||Directory.Exists(Root)?"\n保留了未识别或有改动的文件。":"")+(pinWarning?"\nWindows 未确认所有固定项清理请求。如仍看到 ChatGPT (Originium)，可右键取消固定。":""));
   return 0;
 }
 static int Install(){
   Check(!Same(Here,Launcher),"请使用独立的安装包。");
   foreach(string d in new[]{Base,Desktop,Menu}){Check(Path.IsPathRooted(d),"没有找到用户目录。");Plain(d,true);}
   if(File.Exists(Manifest)){
     Check(Key().Length==32&&File.Exists(Launcher)&&HashPath(Here)==HashPath(Launcher)&&!File.Exists(StopFile)&&Links(Key(),false,false)&&Entries().All(Valid),"已有不同版本或安装不完整，请先使用原安装包还原。");
     Info("已安装相同版本。请从桌面的 ChatGPT (Originium) 启动。");return 0;
   }
   Check(!Directory.Exists(Root)&&!File.Exists(Root),"目标目录已有其他内容，已停止。");
   foreach(string f in new[]{DeskLink,AppLink,UndoLink})Check(!File.Exists(f)&&!Directory.Exists(f),"已有同名快捷方式，已保留。");
   if(Directory.Exists(MenuDir))Plain(MenuDir,true);
   Check(PackageOK(),"当前商店版或运行库未通过兼容性检查，已取消安装。");
   string key=Guid.NewGuid().ToString("N");
   Directory.CreateDirectory(Root);Plain(Root,true);
   using(var stream=new FileStream(Manifest,FileMode.CreateNew,FileAccess.Write)){byte[] b=Encoding.ASCII.GetBytes(key);stream.Write(b,0,b.Length);}
   try {
     foreach(string d in KnownDirs) {string full=Path.Combine(Root,d);Directory.CreateDirectory(full);Plain(full,true);}
     foreach(string n in Entries()){
       using(var dest=new FileStream(Target(n),FileMode.CreateNew,FileAccess.Write))using(var input=Embedded(n))input.CopyTo(dest);
       Check(Valid(n),"资源校验未通过。");
     }
     File.Copy(Here,Launcher,false);
     Check(HashPath(Launcher)==HashPath(Here),"启动器校验未通过。");
     Directory.CreateDirectory(MenuDir);
     Check(Links(key,true,false)&&Links(key,false,false),"快捷方式校验未通过。");
     var check=new ProcessStartInfo(Launcher,"--audit"){UseShellExecute=false,WorkingDirectory=Root,CreateNoWindow=true};
     using(var p=Process.Start(check))Check(p.WaitForExit(45000)&&p.ExitCode==0,"增强层自检未通过。");
     Note("installed");
     try{ShortcutId(true);}catch{}
   }catch{
     bool prev=silent;silent=true;try{Restore();}finally{silent=prev;}throw;
   }
   Info("安装完成。保存工作并从托盘完全退出 ChatGPT，然后双击桌面的 ChatGPT (Originium)。原来的快捷方式依然可用。");
   return 0;
 }
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode)]static extern int GetPackageFullName(IntPtr process,ref UInt32 length,StringBuilder name);
 static bool Identity(int pid){
   try{
    using(var p=Process.GetProcessById(pid)){
     var b=new StringBuilder(512);UInt32 n=512;
     return p.ProcessName.Equals("ChatGPT",StringComparison.OrdinalIgnoreCase)&&Same(p.MainModule.FileName,Exe)&&GetPackageFullName(p.Handle,ref n,b)==0&&b.ToString()==Build;
    }
   }catch{return false;}
 }
 static bool PackageOK(){
   try{
     // Query registered package only. Do not re-register, change settings or start an update.
     var query=new ProcessStartInfo(Path.Combine(Environment.SystemDirectory,@"WindowsPowerShell\v1.0\powershell.exe"),
       "-NoProfile -NonInteractive -Command \"Get-AppxPackage -Name OpenAI.Codex | ForEach-Object { $_.PackageFullName+'|'+$_.SignatureKind+'|'+$_.Status+'|'+$_.InstallLocation }\""){
       UseShellExecute=false,CreateNoWindow=true,RedirectStandardOutput=true,RedirectStandardError=true,WorkingDirectory=Environment.SystemDirectory
     };
     string current;
     using(var p=Process.Start(query)){
       if(!p.WaitForExit(10000)||p.ExitCode!=0)return false;
       current=p.StandardOutput.ReadToEnd().Trim();
     }
#if QA
     if(Scenario=="version")current="OpenAI.Codex_99.0.0.0_x64__2p2nqsd0c76g0|Store|Ok|future";
#endif
     if(!current.Equals(Build+"|Store|Ok|"+Path.GetDirectoryName(AppDir),StringComparison.OrdinalIgnoreCase))return false;
     if(!File.Exists(Exe)||!File.Exists(Alias)||!File.Exists(Node)||HashPath(Node)!=NodeSHA)return false;
     return (File.GetAttributes(Alias)&FileAttributes.ReparsePoint)!=0;
   }catch{return false;}
 }
 static HashSet<int> Active(){
    var ids=new HashSet<int>();
    using(var items=new ManagementObjectSearcher("SELECT ProcessId,ExecutablePath,CommandLine FROM Win32_Process WHERE Name='ChatGPT.exe'"))
    using(var values=items.Get()){
      foreach(ManagementObject p in values){
        string line=p["CommandLine"] as string, exe=p["ExecutablePath"] as string;
        if(line==null||exe==null||!Same(exe,Exe))continue;
        if(line.IndexOf("--type=",StringComparison.OrdinalIgnoreCase)>=0||line.IndexOf("--user-data-dir=",StringComparison.OrdinalIgnoreCase)>=0)continue;
        ids.Add(Convert.ToInt32(p["ProcessId"]));
      }
    }return ids;
 }
 static bool HasLayer(HashSet<int> current){
   try{
    string f=Path.Combine(State,"status.txt");Plain(f,false);
    if(new FileInfo(f).Length>90||File.ReadAllText(f).Trim()!="active")return false;
    foreach(var id in current){
      if(!Identity(id))continue;
      using(var proc=Process.GetProcessById(id)){
         if(File.GetLastWriteTimeUtc(f)>=proc.StartTime.ToUniversalTime())return true;
      }
    }
   }catch{}
   return false;
 }
 // Resolve Windows' existing desktop shortcut registration. The cache is
 // a lookup hint only. Validate the shell target, name and generated ID on
 // every use. Never modify an installed .lnk, a package ID or Explorer's pins.
 static string RegisteredId(object item) {
   if(item==null)return null;
   try{
     dynamic app=item;
     if((string)app.Name!="ChatGPT (Originium)")return null;
     string id=app.ExtendedProperty("System.AppUserModel.ID") as string;
     string target=app.ExtendedProperty("System.Link.TargetParsingPath") as string;
     Guid guid;
     const string prefix="Microsoft.AutoGenerated.";
     if(id==null||target==null||!id.StartsWith(prefix,StringComparison.Ordinal)||
        !Guid.TryParseExact(id.Substring(prefix.Length),"B",out guid)||!Same(target,Launcher))return null;
     return id;
   }catch{return null;}
   finally{if(Marshal.IsComObject(item))Marshal.FinalReleaseComObject(item);}
 }
 static string ShortcutId(bool cache) {
   Plain(State,true);
   if(!Link(AppLink,Launcher,"--launch",Key(),false,false))return null;
#if QA
   return "Originium.UI.IsolatedLab";
#else
   var file=Path.Combine(State,"shell-id.txt");
   dynamic shell=null,folder=null,items=null;
   try{
     shell=Activator.CreateInstance(Type.GetTypeFromProgID("Shell.Application"));
     folder=shell.NameSpace("shell:AppsFolder");
     if(folder==null)return null;
     if(File.Exists(file)){
        Plain(file,false);
        if(new FileInfo(file).Length<=96){
          string saved=File.ReadAllText(file).Trim();
          if(Regex.IsMatch(saved,@"^Microsoft\.AutoGenerated\.\{[a-fA-F0-9\-]{36}\}$")){
            string found=RegisteredId((object)folder.ParseName(saved));
            if(found==saved)return found;
          }
        }
     }
     items=folder.Items();
     foreach(object item in items){
       string found=RegisteredId(item);
       if(found==null)continue;
       if(cache&&!File.Exists(StopFile))try{
         if(File.Exists(file))DeleteFile(file);
         using(var stream=new FileStream(file,FileMode.CreateNew,FileAccess.Write)){
           var b=Encoding.ASCII.GetBytes(found);stream.Write(b,0,b.Length);
         }
       }catch{}
       return found;
     }
     return null;
   }finally{
     foreach(object x in new object[]{items,folder,shell})if(x!=null&&Marshal.IsComObject(x))Marshal.FinalReleaseComObject(x);
   }
#endif
 }
 // The main application must be a verified child of this installation's
 // controller. Ordinary Store launches and other profiles are out of scope.
 static bool ChildOfLayer(Process child,bool removing=false){
   if(!Identity(child.Id))return false;
   int parent=0;
   using(var query=new ManagementObjectSearcher("SELECT ParentProcessId,CommandLine FROM Win32_Process WHERE ProcessId="+child.Id))
   using(var rows=query.Get()){
     foreach(ManagementObject row in rows){
       string line=row["CommandLine"] as string;
       if(line==null||!line.Contains("--remote-debugging-pipe")||line.Contains("--type="))return false;
#if QA
       if(!line.Contains("--user-data-dir="+Path.Combine(Path.GetDirectoryName(QaPaths.LabHost),@"profiles\interactive\electron")))return false;
#else
       if(line.Contains("--user-data-dir")||!line.Contains("--force-prefers-no-reduced-motion"))return false;
#endif
       parent=Convert.ToInt32(row["ParentProcessId"]);
     }
   }
   // In-place upgrades can leave a controller from a previous version alive.
   // During uninstall it may exit before cleanup reaches this window. Only
   // clear an exact match to our link on the validated enhanced profile.
   if(removing&&parent>0&&File.Exists(StopFile)&&!child.HasExited)return true;
   if(parent<=0)return false;
   using(var host=Process.GetProcessById(parent)){
     if(!Same(host.MainModule.FileName,Node)||host.StartTime>child.StartTime||host.SessionId!=child.SessionId)return false;
     using(var query=new ManagementObjectSearcher("SELECT CommandLine FROM Win32_Process WHERE ProcessId="+parent))
     using(var rows=query.Get()){
       foreach(ManagementObject row in rows){
         string line=row["CommandLine"] as string;
#if QA
         string tail="\""+QaPaths.LabHost+"\"";
#else
         string tail="\""+Path.Combine(Root,@"desktop\main.cjs")+"\" --launch";
#endif
         if(line!=null&&line.EndsWith(tail,StringComparison.OrdinalIgnoreCase)&&!host.HasExited&&!child.HasExited)return true;
       }
     }
   }
   return false;
 }
 static int Group(int pid,string action,bool removing=false) {
   bool attach=action=="--attach-group", release=action=="--detach-group";
   if(pid<=0||!Same(Here,Launcher)&&!release)return 21;
   if(attach && !LayerOK())return 22;
   using(var child=Process.GetProcessById(pid)){
     if(!ChildOfLayer(child,removing&&release))return 23;
     string id=ShortcutId(attach);
     if(id==null)return 24;
     var group=new WindowGroup(pid,id);
     var watch=Stopwatch.StartNew();
     long at=-1;
     while(!child.HasExited){
       if(attach && (File.Exists(StopFile)||!File.Exists(Manifest))){group.Reset();return 25;}
       group.Scan(attach,release);
       if(release)return group.Matched==0&&group.LastError==0?0:26;
       bool all=group.Seen>0&&group.Matched==group.Seen&&group.LastError==0;
       if(!attach)return all?0:27;
       if(all&&group.VisibleMatched>0){
          if(at<0)at=watch.ElapsedMilliseconds;
          if(watch.ElapsedMilliseconds-at>=260)return 0;
       }else at=-1;
       if(watch.ElapsedMilliseconds>=9500)return all?0:28;
       if(child.WaitForExit(watch.ElapsedMilliseconds<3000?18:90))break;
     }
   }
   return 29;
 }
 static int Stock(string why){
    if(why!="focus-current")Note(why);
#if QA
    File.WriteAllText(Path.Combine(QaPaths.Home,"fallback.txt"),Aumid+" "+why);
#else
    Process.Start(new ProcessStartInfo(Path.Combine(Windows,"explorer.exe"),Aumid){UseShellExecute=false});
#endif
    return 0;
 }
 static int NodeRun(bool audit){
    var si=new ProcessStartInfo(Node,"\""+Path.Combine(Root,@"desktop\main.cjs")+"\" "+(audit?"--audit":"--launch")){
      UseShellExecute=false,CreateNoWindow=true,RedirectStandardOutput=true,WorkingDirectory=Environment.SystemDirectory
    };
    foreach(string key in new[]{"NODE_OPTIONS","NODE_PATH","ELECTRON_RUN_AS_NODE","NODE_V8_COVERAGE","ELECTRON_ENABLE_LOGGING"})si.EnvironmentVariables.Remove(key);
#if QA
    si.Arguments="\""+QaPaths.LabHost+"\""+(audit?" --audit":"");
#endif
    using(var p=Process.Start(si)){
       if(audit)return p.WaitForExit(30000)&&p.ExitCode==0?0:7;
       var read=p.StandardOutput.ReadLineAsync();
       if(!read.Wait(35000)){Note("delayed-launch");return 9;}
       if(read.Result=="STARTED"){Note("start-requested");return 0;}
       if(read.Result=="CANCEL")return 0;
       return Stock("stock-preflight");
    }
 }
 static int Run(bool audit){
    if(!LayerOK())return audit?5:Stock("stock-layer");
    if(!PackageOK())return audit?6:Stock("stock-package");
    if(audit)return NodeRun(true);
#if !QA
    var current=Active();
    if(current.Count>0){
      if(HasLayer(current))return Stock("focus-current");
      Note("already-running");
      Info("ChatGPT 正在运行。请保存工作，从托盘菜单完全退出 ChatGPT，再双击 ChatGPT (Originium)。当前窗口不会被关闭。");
      return 0;
    }
#endif
    if(File.Exists(StopFile)||!File.Exists(Manifest))return 0;
    return NodeRun(false);
 }
 [STAThread]static int Main(string[] args){
    Setup();
    string action=args.Length<1?(Same(Here,Launcher)?"--launch":"--help"):args[0];
    silent=args.Contains("--quiet")||action=="--identity"||action=="--audit"||action=="--validate"||action=="--preflight";
    try{
      if(action=="--attach-group"||action=="--inspect-group"||action=="--detach-group"){
        silent=true;int pid;
        return args.Length==2&&int.TryParse(args[1],out pid)?Group(pid,action):2;
      }
      if(action=="--identity"){int id;return args.Length==2&&int.TryParse(args[1],out id)&&Identity(id)?0:2;}
      if(action=="--preflight")return PackageOK()?0:6;
      if(action=="--status"){
        if(!LayerOK()||!PackageOK()){Info("当前版本未通过增强层兼容性检查。可以继续从官方入口启动原版。");return 6;}
        var active=Active();
        bool running=HasLayer(active);
        Info(running?"增强层已加载。可以前往设置中的外观选项切换主题。":(active.Count>0?"已安装，当前窗口仍是原版。请在保存工作后从托盘退出 ChatGPT，再打开 ChatGPT (Originium)。":"已安装。请从桌面的 ChatGPT (Originium) 启动。"));
        return running?0:(active.Count>0?11:12);
      }
      if(action=="--validate")return Links(Key(),false,false)&&HashPath(Here)==HashPath(Launcher)&&Entries().All(Valid)?0:8;
#if QA
      if(args.Contains("--version-mismatch"))Scenario="version";
#endif
      if(action=="--audit")return Run(true);
      if(action=="--help"){Info("请使用 Install.cmd 安装增强层。使用 Restore-Original.cmd 可以独立还原。");return 0;}
      if(action=="--install"||action=="--restore"||action=="--launch"){
        bool own;
        using(var mutex=new Mutex(true,@"Local\Originium.UserAction."+Environment.UserName,out own)){
          if(!own){Info("另一项操作尚未完成，请稍后再试。");return 10;}
          try{
            if(action=="--install")return Install();
            if(action=="--restore")return Restore();
            try{return Run(false);}catch{return Stock("stock-error");}
          }finally{mutex.ReleaseMutex();}
        }
      }
      return 1;
    }catch(Exception e){
       if(!silent)MessageBox.Show(e.Message,Product,MessageBoxButtons.OK,MessageBoxIcon.Warning);
#if QA
       File.WriteAllText(Path.Combine(QaPaths.Home,"qa-error.txt"),e.ToString());
#endif
       return 4;
    }
 }
}
