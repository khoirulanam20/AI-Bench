import ReactMarkdown from 'react-markdown';

export default function BenchmarkOutput({ content }: { content: string }) {
  return (
    <div className="benchmark-output">
      <ReactMarkdown>{content}</ReactMarkdown>
    </div>
  );
}
