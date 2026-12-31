using System;
using System.IO;
using System.Runtime.InteropServices;

// Windows installer cleanup. The caller must authenticate the link (installation
// marker, expected location, target and arguments) before passing it here.
internal static class ShortcutPins {
    [ComImport, Guid("4CD19ADA-25A5-4A32-B3B7-347BEE5BE36B"),
     InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IStartMenuPinnedList {
        [PreserveSig] int RemoveFromList(IntPtr shellItem);
    }
    [DllImport("shell32.dll", CharSet=CharSet.Unicode, ExactSpelling=true)]
    static extern int SHCreateItemFromParsingName(string path, IntPtr bindContext, ref Guid iid, out IntPtr item);

    // RemoveFromList is for the desktop taskbar. Windows resolves modern
    // Start pins separately when the installed Programs shortcut is removed.
    internal static bool RemoveTaskbarShortcut(string link) {
#if QA
        // The mock installer never asks Explorer to change real taskbar pins.
        return false;
#else
        object instance = null;
        IntPtr item = IntPtr.Zero;
        try {
            if (!Path.IsPathRooted(link) || !link.EndsWith(".lnk", StringComparison.OrdinalIgnoreCase)
                || !File.Exists(link) || (File.GetAttributes(link)&FileAttributes.ReparsePoint)!=0) return false;
            var iid = new Guid("43826D1E-E718-42EE-BC55-A1E261C37BFE");
            if (SHCreateItemFromParsingName(link,IntPtr.Zero,ref iid,out item)!=0 || item==IntPtr.Zero) return false;
            instance = Activator.CreateInstance(Type.GetTypeFromCLSID(
                new Guid("A2A9545D-A0C2-42B4-9708-A0B2BADD77C8"),true));
            return ((IStartMenuPinnedList)instance).RemoveFromList(item)>=0;
        } catch (Exception) {
            // A shell error must not prevent removal of the enhancement itself.
            return false;
        } finally {
            if (item!=IntPtr.Zero) Marshal.Release(item);
            if (instance!=null && Marshal.IsComObject(instance)) Marshal.FinalReleaseComObject(instance);
        }
#endif
    }
}
