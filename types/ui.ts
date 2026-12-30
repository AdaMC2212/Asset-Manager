export type AppModule = 'manager' | 'investment';

export type QuickActionType =
  | 'open_module'
  | 'open_asset'
  | 'add_trade'
  | 'add_transaction'
  | 'refresh';

export interface CommandSearchItem {
  id: string;
  name: string;
  type: 'module' | 'asset' | 'action';
  module?: AppModule;
  keywords?: string[];
  action?: QuickActionType;
}
