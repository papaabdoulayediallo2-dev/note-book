export interface Snippet {
  id: string;
  name: string;
  keyword: string;
  content: string;
  category: string;
  auto_expand?: boolean;
  usage_count?: number;
}

export interface TextExpanderConfig {
  enabled: boolean;
  trigger_mode: 'instant' | 'delimiter' | string;
  char_delay_ms: number;
  backspace_delay_ms: number;
  paste_mode: 'auto' | 'typing' | 'clipboard' | string;
  form_opacity?: number;
}

export interface SnippetFormField {
  key: string;
  label: string;
  default_value: string;
  multiline: boolean;
}
