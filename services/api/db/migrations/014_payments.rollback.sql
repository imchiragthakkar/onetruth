-- Migration 014 rollback
DROP SEQUENCE IF EXISTS invoice_seq;
DROP TABLE IF EXISTS payment_orders;
