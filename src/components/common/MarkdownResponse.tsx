import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

type Props = { children: string; className?: string };

export function MarkdownResponse({ children, className = '' }: Props) {
  return <div className={`min-w-0 break-words text-sm leading-7 text-slate-800 dark:text-slate-100 ${className}`}>
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        h1: ({ children: content }) => <h1 className="mb-3 mt-6 text-xl font-bold leading-tight first:mt-0 sm:text-2xl">{content}</h1>,
        h2: ({ children: content }) => <h2 className="mb-2 mt-5 text-lg font-bold leading-tight first:mt-0">{content}</h2>,
        h3: ({ children: content }) => <h3 className="mb-2 mt-4 text-base font-bold leading-tight first:mt-0">{content}</h3>,
        p: ({ children: content }) => <p className="my-2 whitespace-pre-wrap">{content}</p>,
        ul: ({ children: content }) => <ul className="my-3 list-disc space-y-1 pl-6 marker:text-blue-500">{content}</ul>,
        ol: ({ children: content }) => <ol className="my-3 list-decimal space-y-1 pl-6 marker:font-semibold marker:text-blue-600">{content}</ol>,
        li: ({ children: content }) => <li className="pl-1">{content}</li>,
        strong: ({ children: content }) => <strong className="font-semibold text-slate-900 dark:text-white">{content}</strong>,
        em: ({ children: content }) => <em className="italic">{content}</em>,
        blockquote: ({ children: content }) => <blockquote className="my-3 border-l-4 border-blue-300 pl-4 text-slate-600 dark:border-blue-500 dark:text-slate-300">{content}</blockquote>,
        hr: () => <hr className="my-5 border-slate-200 dark:border-slate-700"/>,
        a: ({ children: content, href }) => <a href={href} target="_blank" rel="noreferrer" className="font-medium text-blue-700 underline decoration-blue-300 underline-offset-2 dark:text-blue-300">{content}</a>,
        code: ({ children: content, className: codeClass }) => codeClass
          ? <code className="text-xs">{content}</code>
          : <code className="rounded bg-slate-200/70 px-1 py-0.5 font-mono text-[0.9em] text-slate-800 dark:bg-slate-700 dark:text-slate-100">{content}</code>,
        pre: ({ children: content }) => <pre className="my-3 max-w-full overflow-x-auto rounded-lg bg-slate-100 p-3 text-xs dark:bg-slate-900">{content}</pre>,
        table: ({ children: content }) => <div className="my-3 max-w-full overflow-x-auto"><table className="w-full border-collapse text-left text-sm">{content}</table></div>,
        th: ({ children: content }) => <th className="border border-slate-300 bg-slate-100 px-3 py-2 font-semibold dark:border-slate-600 dark:bg-slate-800">{content}</th>,
        td: ({ children: content }) => <td className="border border-slate-300 px-3 py-2 align-top dark:border-slate-600">{content}</td>,
      }}
    >{children}</ReactMarkdown>
  </div>;
}
