import './style.scss';
import React, { useState, useEffect, useRef } from 'react';
import { dashboard, bitable, DashboardState, IConfig } from "@lark-base-open/js-sdk";
import { Button, Select, ConfigProvider, Row, Col, Input, Typography, Spin } from '@douyinfe/semi-ui';
import { useConfig } from '../../hooks';
import { useTranslation } from 'react-i18next';
import { TFunction } from 'i18next/typescript/t';
// @ts-ignore
import ReactMarkdown from 'react-markdown';
// @ts-ignore
import remarkGfm from 'remark-gfm';
// @ts-ignore
import rehypeRaw from 'rehype-raw';

// 格式化字段值，处理对象和数组等复杂类型
const formatFieldValue = (value: any): string => {
  if (value === null || value === undefined) {
    return '';
  }
  
  const type = typeof value;
  
  if (type === 'string') {
    return value;
  }
  
  if (type === 'number' || type === 'boolean') {
    return String(value);
  }
  
  if (Array.isArray(value)) {
    return value.map(item => formatFieldValue(item)).join(', ');
  }
  
  if (type === 'object') {
    // 尝试获取对象的关键属性
    if (value.name) {
      return formatFieldValue(value.name);
    }
    if (value.text) {
      return formatFieldValue(value.text);
    }
    if (value.value) {
      return formatFieldValue(value.value);
    }
    // 如果没有关键属性，使用JSON字符串
    try {
      return JSON.stringify(value);
    } catch {
      return '[Object]';
    }
  }
  
  return String(value);
};

interface IMarkdownRendererConfig {
  tableId: string;
  fieldId: string;
  recordId: string;
}

const defaultConfig: IMarkdownRendererConfig = {
  tableId: '',
  fieldId: '',
  recordId: '',
};

export default function MarkdownRenderer(props: { bgColor: string }) {
  const { t, i18n } = useTranslation();
  const [config, setConfig] = useState<IMarkdownRendererConfig>(defaultConfig);
  const [markdownContent, setMarkdownContent] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [tablesLoading, setTablesLoading] = useState<boolean>(false);
  const [fieldsLoading, setFieldsLoading] = useState<boolean>(false);
  const [recordsLoading, setRecordsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [tables, setTables] = useState<Array<{ id: string; name: string }>>([]);
  const [fields, setFields] = useState<Array<{ id: string; name: string }>>([]);
  const [records, setRecords] = useState<Array<{ id: string; name: string }>>([]);

  const isCreate = dashboard.state === DashboardState.Create;
  const isConfig = dashboard.state === DashboardState.Config || isCreate;

  // 获取记录列表
  const fetchRecords = async (fieldId?: string) => {
    const currentFieldId = fieldId || config.fieldId;
    if (!config.tableId || !currentFieldId) return;
    setRecordsLoading(true);
    setError('');
    try {
      console.log('Fetching records for field:', currentFieldId);
      const base = bitable.base;
      const table = await base.getTable(config.tableId);
      // 获取记录ID列表
      const recordIdList = await table.getRecordIdList();
      console.log('Found', recordIdList.length, 'records');
      // 为每个记录获取数据
      const recordsWithNames = await Promise.all(
        recordIdList.map(async (recordId) => {
          try {
            // 获取记录
            const record = await table.getRecordById(recordId);
            // 尝试从指定字段获取值作为记录名称
            let recordName = '';
            try {
              const fieldValue = record.fields[currentFieldId];
              recordName = formatFieldValue(fieldValue);
            } catch (e) {
              console.error('Failed to get cell value:', e);
            }
            // 如果字段值为空，则使用记录ID的前8位作为名称
            if (!recordName) {
              recordName = `Record ${recordId.substring(0, 8)}`;
            }
            return {
              id: recordId,
              name: recordName
            };
          } catch (e) {
            console.error('Failed to get record:', e);
            return {
              id: recordId,
              name: `Record ${recordId.substring(0, 8)}`
            };
          }
        })
      );
      console.log('Records fetched:', recordsWithNames);
      setRecords(recordsWithNames);
    } catch (err) {
      console.error('Failed to fetch records:', err);
      setError(t('error.fetch.records'));
    } finally {
      setRecordsLoading(false);
    }
  };

  // 初始化表格列表
  useEffect(() => {
    const fetchTables = async () => {
      setTablesLoading(true);
      setError('');
      try {
        const base = bitable.base;
        const tableList = await base.getTableList();
        // 为每个表格获取名称
        const tablesWithNames = await Promise.all(
          tableList.map(async (table) => {
            try {
              const name = await table.getName();
              return { id: table.id, name: name || table.id };
            } catch (e) {
              console.error('Failed to get table name:', e);
              return { id: table.id, name: table.id };
            }
          })
        );
        setTables(tablesWithNames);
      } catch (err) {
        console.error('Failed to fetch tables:', err);
        setError(t('error.fetch.tables'));
      } finally {
        setTablesLoading(false);
      }
    };
    fetchTables();
  }, [i18n.language]);

  // 当表格变化时，更新字段列表
  useEffect(() => {
    const fetchFields = async () => {
      if (!config.tableId) return;
      setFieldsLoading(true);
      setError('');
      try {
        const base = bitable.base;
        const table = await base.getTable(config.tableId);
        const fieldList = await table.getFieldList();
        // 为每个字段获取名称
        const fieldsWithNames = await Promise.all(
          fieldList.map(async (field) => {
            try {
              const name = await field.getName();
              return { id: field.id, name: name || field.id };
            } catch (e) {
              console.error('Failed to get field name:', e);
              return { id: field.id, name: field.id };
            }
          })
        );
        setFields(fieldsWithNames);
      } catch (err) {
        console.error('Failed to fetch fields:', err);
        setError(t('error.fetch.fields'));
      } finally {
        setFieldsLoading(false);
      }
    };
    fetchFields();
  }, [config.tableId, i18n.language]);

  // 当表格或字段变化时，更新记录列表
  useEffect(() => {
    fetchRecords();
  }, [config.tableId, config.fieldId, i18n.language]);

  // 当配置变化时，获取并渲染Markdown内容
  const fetchMarkdownContent = async () => {
    if (!config.tableId || !config.fieldId || !config.recordId) return;
    setLoading(true);
    setError('');
    try {
      const base = bitable.base;
      const table = await base.getTable(config.tableId);
      // 获取指定记录
      const record = await table.getRecordById(config.recordId);
      // 从记录中获取指定字段的Markdown内容
      const fieldValue = record.fields[config.fieldId];
      const content = formatFieldValue(fieldValue);
      setMarkdownContent(content);
    } catch (err) {
      console.error('Failed to fetch markdown content:', err);
      setError(t('error.fetch.content'));
      setMarkdownContent('');
    } finally {
      setLoading(false);
    }
  };

  // 当配置变化时，获取并渲染Markdown内容
  useEffect(() => {
    fetchMarkdownContent();
  }, [config.tableId, config.fieldId, config.recordId, i18n.language]);

  // 监听表格记录修改事件，自动重新渲染Markdown内容
  useEffect(() => {
    let off: (() => void) | undefined;

    const setupRecordModifyListener = async () => {
      if (!config.tableId || !config.fieldId || !config.recordId) return;

      try {
        const base = bitable.base;
        const table = await base.getTable(config.tableId);
        
        // 设置记录修改事件监听器
        off = table.onRecordModify((event) => {
          console.log('Record modify event:', event);
          // 检查修改的记录是否是当前配置的记录，以及修改的字段是否包含当前配置的字段
          if (event.data.recordId === config.recordId && event.data.fieldIds.includes(config.fieldId)) {
            console.log('Relevant record modified, refreshing markdown content');
            // 触发Markdown内容的重新渲染
            fetchMarkdownContent();
          }
        });
      } catch (err) {
        console.error('Failed to setup record modify listener:', err);
      }
    };

    setupRecordModifyListener();

    // 清理函数，移除事件监听器
    return () => {
      if (off) {
        off();
      }
    };
  }, [config.tableId, config.fieldId, config.recordId]);

  // 配置更新处理
  const updateConfig = (res: IConfig) => {
    if (res.customConfig) {
      const customConfig = res.customConfig as Record<string, unknown>;
      setConfig({
        tableId: customConfig.tableId as string || '',
        fieldId: customConfig.fieldId as string || '',
        recordId: customConfig.recordId as string || '',
      });
      dashboard.setRendered();
    }
  };

  useConfig(updateConfig);

  // 保存配置
  const onSaveConfig = () => {
    dashboard.saveConfig({
      customConfig: config,
      dataConditions: [],
    } as any);
  };

  return (
    <main style={{ backgroundColor: props.bgColor }} className={isConfig ? 'main-config' : 'main'}>
      <div className='content'>
        {isConfig ? (
          <ConfigPanel 
            t={t} 
            config={config} 
            setConfig={setConfig} 
            tables={tables}
            fields={fields}
            records={records}
            onSaveConfig={onSaveConfig}
            error={error}
            tablesLoading={tablesLoading}
            fieldsLoading={fieldsLoading}
            recordsLoading={recordsLoading}
            fetchRecords={fetchRecords}
          />
        ) : (
          <MarkdownView 
            config={config} 
            markdownContent={markdownContent}
            loading={loading}
            error={error}
          />
        )}
      </div>
    </main>
  );
}

interface IConfigPanelProps {
  t: TFunction<"translation", undefined>;
  config: IMarkdownRendererConfig;
  setConfig: React.Dispatch<React.SetStateAction<IMarkdownRendererConfig>>;
  tables: Array<{ id: string; name: string }>;
  fields: Array<{ id: string; name: string }>;
  records: Array<{ id: string; name: string }>;
  onSaveConfig: () => void;
  error: string;
  tablesLoading: boolean;
  fieldsLoading: boolean;
  recordsLoading: boolean;
  fetchRecords: (fieldId?: string) => Promise<void>;
}

function ConfigPanel({ t, config, setConfig, tables, fields, records, onSaveConfig, error, tablesLoading, fieldsLoading, recordsLoading, fetchRecords }: IConfigPanelProps) {
  return (
    <div className='config-panel'>
      <div className='form'>
        <Typography.Title>{t('config.title')}</Typography.Title>
        
        {error && (
          <div className='error-container' style={{ marginBottom: 20 }}>
            <Typography.Text type='danger'>{error || t('error.fetch.failed')}</Typography.Text>
          </div>
        )}
        
        <Row gutter={20}>
          <Col span={24}>
            <Typography.Text strong>{t('config.table')}</Typography.Text>
            <Select
              style={{ width: '100%', marginTop: 8 }}
              value={config.tableId}
              onChange={(value) => {
                setConfig({
                  ...config,
                  tableId: value as string || '',
                  fieldId: '',
                  recordId: '',
                });
              }}
              loading={tablesLoading}
            >
              {tables.map(table => (
                <Select.Option key={table.id} value={table.id}>
                  {table.name}
                </Select.Option>
              ))}
            </Select>
          </Col>
        </Row>
        
        <Row gutter={20} style={{ marginTop: 20 }}>
          <Col span={24}>
            <Typography.Text strong>{t('config.field')}</Typography.Text>
            <Select
              style={{ width: '100%', marginTop: 8 }}
              value={config.fieldId}
              onChange={(value) => {
                const newFieldId = value as string || '';
                setConfig({
                  ...config,
                  fieldId: newFieldId,
                  recordId: '',
                });
                // 当字段变化时，手动触发记录列表的更新，并传递最新的字段ID
                fetchRecords(newFieldId);
              }}
              disabled={!config.tableId}
              loading={fieldsLoading}
            >
              {fields.map(field => (
                <Select.Option key={field.id} value={field.id}>
                  {field.name}
                </Select.Option>
              ))}
            </Select>
          </Col>
        </Row>
        
        <Row gutter={20} style={{ marginTop: 20 }}>
          <Col span={24}>
            <Typography.Text strong>{t('config.record')}</Typography.Text>
            <Select
              style={{ width: '100%', marginTop: 8 }}
              value={config.recordId}
              onChange={(value) => {
                setConfig({
                  ...config,
                  recordId: value as string || '',
                });
              }}
              disabled={!config.fieldId}
              loading={recordsLoading}
            >
              {records.map(record => (
                <Select.Option key={record.id} value={record.id}>
                  {record.name}
                </Select.Option>
              ))}
            </Select>
          </Col>
        </Row>
        
        <Button
          className='btn'
          theme='solid'
          onClick={onSaveConfig}
          style={{ marginTop: 30 }}
        >
          {t('confirm')}
        </Button>
      </div>
    </div>
  );
}

interface IMarkdownViewProps {
  config: IMarkdownRendererConfig;
  markdownContent: string;
  loading: boolean;
  error: string;
}

function MarkdownView({ config, markdownContent, loading, error }: IMarkdownViewProps) {
  return (
    <div className='markdown-view'>
      {loading ? (
        <div className='loading-container'>
          <Spin size='large' />
          <Typography.Text style={{ marginTop: 16 }}>Loading...</Typography.Text>
        </div>
      ) : error ? (
        <div className='error-container'>
          <Typography.Text type='danger'>{error || 'Please check your configuration and try again.'}</Typography.Text>
        </div>
      ) : (
        <div className='markdown-content'>
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            rehypePlugins={[rehypeRaw]}
          >
            {markdownContent || '# No Content\n\nPlease configure the plugin to display Markdown content.'}
          </ReactMarkdown>
        </div>
      )}
    </div>
  );
}
