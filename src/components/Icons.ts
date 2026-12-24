/*
 Icons.ts - every icon of the WebUI, under a name of our own

 A name says what the icon means here, not what is in the picture. To change an icon, change its line below: no other
 file knows which library or picture is behind a name. Two names may share a picture. The names re-exported here are
 the only icons in the bundle.

 Libraries, both drawn on 24 x 24 px with 2 px lines:
 - Feather (MIT): https://feathericons.com
 - Tabler (MIT): https://tabler.io/icons, for what Feather lacks: machine tools
 An icon of another library fits if it is a Preact component that takes size, class and style.

 A lint rule (vite.config.mts) forbids importing these libraries anywhere else, except in Images/icons.tsx: the list
 of icons for macros, extra pages and extensions. Its names are saved in preferences.json, so they must stay.
*/

// The machine
export {
    XOctagon as QuickStopIcon,
    Pause as HoldIcon,
    Play as ResumeIcon,
    RefreshCcw as SoftResetIcon,
    Unlock as UnlockIcon,
    Moon as SleepIcon,
    Play as RunIcon,
    UploadCloud as UploadAndRunIcon,
    UploadCloud as UpdateIcon,
    Home as HomeIcon,
    MoreHorizontal as AllIcon,
    Move as JogIcon,
    ChevronUp as JogUpIcon,
    ChevronDown as JogDownIcon,
    ChevronLeft as JogLeftIcon,
    ChevronRight as JogRightIcon,
    StopCircle as StopIcon,
    Zap as SpindleStopIcon,
    Loader as LaserIcon,
    Sun as LaserTestIcon,
    Power as PowerIcon,
    Layers as StatusIcon,
    Cast as MacrosIcon,
    Tool as MachineIcon,
} from "preact-feather"
export {
    IconHammerDrill as SpindleIcon,
    IconDroplet as FloodIcon,
    IconSpray as MistIcon,
    IconFocus2 as ProbeIcon,
    IconGauge as OverridesIcon,
} from "@tabler/icons-preact"

// Pages
export {
    Server as DashboardIcon,
    Terminal as TerminalIcon,
    Settings as SettingsIcon,
    Menu as MenuIcon,
    Wifi as WifiIcon,
    FileText as ConfigFileIcon,
    LogOut as LogOutIcon,
    Sun as LightThemeIcon,
    Moon as DarkThemeIcon,
    Bell as NotificationsIcon,
} from "preact-feather"
export { IconDeviceSdCard as FilesIcon } from "@tabler/icons-preact"

// Messages and states
export {
    AlertCircle as AlertIcon,
    AlertTriangle as WarningIcon,
    Info as InfoIcon,
    MessageSquare as MessageIcon,
    HelpCircle as QuestionIcon,
    Flag as ChangedIcon,
    CheckCircle as CheckedIcon,
    Circle as UncheckedIcon,
    PauseCircle as PausedIcon,
    Lock as ProtectedIcon,
    HardDrive as BoardIcon,
    Frown as NoConnectionIcon,
    Slash as DisconnectedIcon,
    Minus as LineIcon,
} from "preact-feather"

// Actions
export {
    Plus as AddIcon,
    Trash2 as DeleteIcon,
    XCircle as ClearIcon,
    XCircle as CancelIcon,
    Edit3 as EditIcon,
    Save as SaveIcon,
    RotateCcw as UndoIcon,
    RefreshCcw as RefreshIcon,
    Search as SearchIcon,
    Send as SendIcon,
    Upload as UploadIcon,
    Download as DownloadIcon,
    Download as ImportIcon,
    ExternalLink as ExportIcon,
    Sliders as OptionsIcon,
    MoreVertical as MoreIcon,
    List as ListIcon,
    Layout as LayoutIcon,
    Menu as DragIcon,
    Eye as ShowIcon,
    EyeOff as HideIcon,
    Play as PlayIcon,
    Pause as PauseIcon,
    Aperture as SnapshotIcon,
    BookOpen as ReadIcon,
    LifeBuoy as HelpIcon,
    Github as GithubIcon,
} from "preact-feather"

// Directions and sizes
export {
    ArrowUp as UpIcon,
    ArrowDown as DownIcon,
    ArrowLeft as LeftIcon,
    ArrowRight as RightIcon,
    ChevronUp as PreviousIcon,
    ChevronDown as NextIcon,
    ChevronDown as ExpandIcon,
    ChevronUp as CollapseIcon,
    Minimize2 as CloseItemIcon,
    ChevronsRight as WidenIcon,
    ChevronsLeft as NarrowIcon,
    Maximize as FullScreenIcon,
    Minimize as ExitFullScreenIcon,
} from "preact-feather"

// Files
export { Folder as FolderIcon, FolderPlus as NewFolderIcon, File as FileIcon } from "preact-feather"
