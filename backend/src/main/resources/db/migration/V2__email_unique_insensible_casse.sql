-- L'unicité de l'e-mail ne doit pas dépendre des majuscules (Awa@uadb.sn = awa@uadb.sn)
CREATE UNIQUE INDEX ux_users_email_lower ON users (lower(email));
