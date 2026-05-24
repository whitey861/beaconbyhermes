import { useEffect, useRef } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import Image from "@tiptap/extension-image";
import { Table, TableRow, TableHeader, TableCell } from "@tiptap/extension-table";
import { Button } from "@/components/ui/button";
import { Bold, Italic, Underline as UnderlineIcon, List, ListOrdered, Heading2, Undo, Redo, Code, Link as LinkIcon, Image as ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface RichTextEditorProps {
  content: string;
  onChange: (html: string) => void;
  placeholder?: string;
  className?: string;
  // When provided, an image toolbar button is shown and pasted/dropped images
  // are uploaded via this callback, which returns the URL to embed.
  onImageUpload?: (file: File) => Promise<string>;
}

export function RichTextEditor({ content, onChange, placeholder = "Start writing...", className, onImageUpload }: RichTextEditorProps) {
  const editorRef = useRef<ReturnType<typeof useEditor> | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const onImageUploadRef = useRef(onImageUpload);
  onImageUploadRef.current = onImageUpload;

  const imageFromClipboard = (data: DataTransfer | null): File | null => {
    if (!data) return null;
    const fromFiles = Array.from(data.files).find(f => f.type.startsWith("image/"));
    if (fromFiles) return fromFiles;
    for (const item of Array.from(data.items)) {
      if (item.kind === "file" && item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) return file;
      }
    }
    return null;
  };

  const uploadAndInsert = async (file: File) => {
    const upload = onImageUploadRef.current;
    if (!upload) return;
    const editor = editorRef.current;
    if (!editor) return;
    const toastId = toast.loading("Uploading image...");
    try {
      const url = await upload(file);
      editor.chain().focus().setImage({ src: url, alt: file.name }).run();
      toast.success("Image added", { id: toastId });
    } catch (e) {
      toast.error("Couldn't upload the image. Try again.", { id: toastId });
    }
  };

  const editor = useEditor({
    extensions: [
      // StarterKit (v3) bundles link and underline, so configure them here
      // rather than adding the standalone extensions (which would duplicate).
      StarterKit.configure({ link: { openOnClick: false, autolink: true } }),
      Placeholder.configure({ placeholder }),
      Image.configure({ inline: false, allowBase64: false }),
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content,
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
    editorProps: {
      attributes: {
        class: "prose prose-sm max-w-none focus:outline-none min-h-[120px] px-3 py-2 text-sm",
      },
      handlePaste: (_view, event) => {
        if (!onImageUploadRef.current) return false;
        const image = imageFromClipboard(event.clipboardData);
        if (image) {
          event.preventDefault();
          void uploadAndInsert(image);
          return true;
        }
        return false;
      },
      handleDrop: (_view, event) => {
        if (!onImageUploadRef.current) return false;
        const image = imageFromClipboard((event as DragEvent).dataTransfer);
        if (image) {
          event.preventDefault();
          void uploadAndInsert(image);
          return true;
        }
        return false;
      },
    },
  });

  editorRef.current = editor;

  // TipTap is uncontrolled: keep it in sync when `content` is set externally
  // (loading an existing article, appending merge fields, etc).
  useEffect(() => {
    if (editor && content !== editor.getHTML()) {
      editor.commands.setContent(content || "", { emitUpdate: false });
    }
  }, [content, editor]);

  if (!editor) return null;

  const setLink = () => {
    const previous = editor.getAttributes("link").href ?? "";
    const url = window.prompt("Link URL", previous);
    if (url === null) return;
    if (url === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  };

  const tools = [
    { icon: Bold, action: () => editor.chain().focus().toggleBold().run(), active: editor.isActive("bold") },
    { icon: Italic, action: () => editor.chain().focus().toggleItalic().run(), active: editor.isActive("italic") },
    { icon: UnderlineIcon, action: () => editor.chain().focus().toggleUnderline().run(), active: editor.isActive("underline") },
    { icon: Heading2, action: () => editor.chain().focus().toggleHeading({ level: 2 }).run(), active: editor.isActive("heading", { level: 2 }) },
    { icon: List, action: () => editor.chain().focus().toggleBulletList().run(), active: editor.isActive("bulletList") },
    { icon: ListOrdered, action: () => editor.chain().focus().toggleOrderedList().run(), active: editor.isActive("orderedList") },
    { icon: Code, action: () => editor.chain().focus().toggleCodeBlock().run(), active: editor.isActive("codeBlock") },
    { icon: LinkIcon, action: setLink, active: editor.isActive("link") },
    { icon: Undo, action: () => editor.chain().focus().undo().run(), active: false },
    { icon: Redo, action: () => editor.chain().focus().redo().run(), active: false },
  ];

  return (
    <div className={cn("border rounded-md bg-background", className)}>
      <div className="flex items-center gap-0.5 border-b px-1.5 py-1">
        {tools.map((tool, i) => (
          <Button key={i} type="button" variant="ghost" size="icon" className={cn("h-7 w-7", tool.active && "bg-muted")} onClick={tool.action}>
            <tool.icon className="h-3.5 w-3.5" />
          </Button>
        ))}
        {onImageUpload && (
          <>
            <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => fileInputRef.current?.click()}>
              <ImageIcon className="h-3.5 w-3.5" />
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={e => {
                const file = e.target.files?.[0];
                if (file) void uploadAndInsert(file);
                e.target.value = "";
              }}
            />
          </>
        )}
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
