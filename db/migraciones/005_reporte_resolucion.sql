-- CU-07 Gestionar reportes (RF-12): resolución escrita por el administrador y sanción aplicada.
ALTER TABLE reporte ADD COLUMN resolucion text NULL;
ALTER TABLE reporte ADD COLUMN sancion varchar(20) NULL;
